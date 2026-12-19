"""
FinSight Transactions Router
Handles listing, filtering, addition, deletion, and financial statistics.
Maintains double-entry accounting balance updates on accounts table.
"""

from fastapi import APIRouter, HTTPException, Query, Depends
from typing import List, Dict, Any, Optional
from datetime import datetime
import time
from backend.db import get_db, row_to_transaction, row_to_account
from backend.auth import get_current_user
from backend.models import TransactionCreate, TransactionResponse

router = APIRouter(prefix="/api/transactions", tags=["Transactions"])

@router.get("", response_model=List[Dict[str, Any]])
def list_transactions(
    month: Optional[str] = Query(None, description="Month filter (e.g., Sep, Aug)"),
    category: Optional[str] = Query(None, description="Category filter"),
    type: Optional[str] = Query(None, description="Transaction type filter (expense/income)"),
    search: Optional[str] = Query(None, description="Search merchant or description"),
    limit: Optional[int] = Query(100, description="Max rows to return"),
    user: Dict[str, Any] = Depends(get_current_user)
):
    conn = get_db()
    cursor = conn.cursor()

    query = "SELECT * FROM transactions WHERE user_id = ?"
    params = [user["id"]]

    if month and month.lower() != "all":
        query += " AND (month = ? OR date LIKE ?)"
        params.extend([month, f"%{month}%"])

    if category and category.lower() != "all":
        query += " AND category = ?"
        params.append(category)

    if type and type.lower() != "all":
        query += " AND type = ?"
        params.append(type.lower())

    if search:
        s = f"%{search.strip().lower()}%"
        query += " AND (LOWER(merchant) LIKE ? OR LOWER(desc) LIKE ? OR LOWER(category) LIKE ?)"
        params.extend([s, s, s])

    query += " ORDER BY created_at DESC LIMIT ?"
    params.append(limit)

    cursor.execute(query, params)
    rows = cursor.fetchall()
    conn.close()
    return [row_to_transaction(r) for r in rows]

@router.post("", response_model=Dict[str, Any])
def create_transaction(tx: TransactionCreate, user: Dict[str, Any] = Depends(get_current_user)):
    import math
    amount = float(tx.amount)
    tx_type = (tx.type or "").strip().lower()

    if not math.isfinite(amount) or amount <= 0:
        raise HTTPException(status_code=400, detail="Transaction amount must be greater than zero.")
    if tx_type not in ("expense", "income"):
        raise HTTPException(status_code=400, detail="Transaction type must be 'expense' or 'income'.")

    conn = get_db()
    cursor = conn.cursor()

    tx_id = tx.id or f"TX-{int(time.time() * 1000)}"
    tx_month = tx.month or datetime.now().strftime("%b")
    tx_date = tx.date or datetime.now().strftime("Today, %d %b %Y")

    # Resolve target account BEFORE inserting transaction so we can enforce balance limits
    target_account = None
    if tx.accountId:
        if tx.accountId in ("cash", "cash-wallet"):
            cursor.execute("SELECT * FROM accounts WHERE (id = 'cash-wallet' OR id = 'cash' OR LOWER(institution) LIKE '%cash%') AND user_id = ? LIMIT 1", (user["id"],))
            target_account = cursor.fetchone()
        else:
            cursor.execute("SELECT * FROM accounts WHERE id = ? AND user_id = ?", (tx.accountId, user["id"]))
            target_account = cursor.fetchone()

    if not target_account and tx.account:
        acc_kw = tx.account.strip().lower()
        if "cash" in acc_kw:
            cursor.execute("SELECT * FROM accounts WHERE (id = 'cash-wallet' OR id = 'cash' OR LOWER(institution) LIKE '%cash%') AND user_id = ? LIMIT 1", (user["id"],))
            target_account = cursor.fetchone()
        else:
            first_word = acc_kw.split()[0]
            cursor.execute("SELECT * FROM accounts WHERE (LOWER(institution) LIKE ? OR LOWER(id) LIKE ?) AND user_id = ? LIMIT 1", (f"%{first_word}%", f"%{first_word}%", user["id"]))
            target_account = cursor.fetchone()

    # Fallback to first active operating bank account for this user
    if not target_account:
        cursor.execute("SELECT * FROM accounts WHERE type = 'bank' AND user_id = ? ORDER BY balance DESC LIMIT 1", (user["id"],))
        target_account = cursor.fetchone()

    new_bal = None
    acc_id_to_update = None
    if target_account:
        acc_dict = dict(target_account)
        acc_id_to_update = acc_dict["id"]
        current_bal = float(acc_dict.get("balance", 0.0) or 0.0)
        acc_type = (acc_dict.get("type") or "").lower()
        credit_limit = float(acc_dict.get("credit_limit", 0.0) or 0.0)

        if tx_type == "expense":
            if acc_type == "credit":
                new_bal = current_bal + amount
                if credit_limit > 0 and new_bal > credit_limit:
                    conn.close()
                    raise HTTPException(
                        status_code=400,
                        detail=f"Expense exceeds credit limit for {acc_dict.get('institution', 'credit account')}."
                    )
            else:
                if current_bal < amount:
                    conn.close()
                    raise HTTPException(
                        status_code=400,
                        detail=f"Insufficient balance in {acc_dict.get('institution', 'account')}. Available: ₹{current_bal:,.2f}."
                    )
                new_bal = current_bal - amount
        else:  # income
            if acc_type == "credit":
                new_bal = max(0.0, current_bal - amount)
            else:
                new_bal = current_bal + amount

    # Insert Transaction
    cursor.execute("""
    INSERT INTO transactions (
        id, merchant, desc, category, method, account, account_id,
        amount, type, date, month, status, icon, icon_class, user_id
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    """, (
        tx_id,
        tx.merchant,
        tx.desc or f"{tx.category} Expense",
        tx.category,
        tx.method or "Direct Payment",
        tx.account or "HDFC",
        acc_id_to_update or tx.accountId,
        amount,
        tx_type,
        tx_date,
        tx_month,
        tx.status or "Completed",
        tx.icon or "💳",
        tx.iconClass or "other-icon",
        user["id"]
    ))

    if target_account and new_bal is not None:
        cursor.execute("UPDATE accounts SET balance = ? WHERE id = ? AND user_id = ?", (new_bal, acc_id_to_update, user["id"]))

    conn.commit()

    cursor.execute("SELECT * FROM transactions WHERE id = ? AND user_id = ?", (tx_id, user["id"]))
    row = cursor.fetchone()
    conn.close()
    return row_to_transaction(row)

@router.delete("/{transaction_id}")
def delete_transaction(transaction_id: str, user: Dict[str, Any] = Depends(get_current_user)):
    conn = get_db()
    cursor = conn.cursor()

    cursor.execute("SELECT * FROM transactions WHERE id = ? AND user_id = ?", (transaction_id, user["id"]))
    tx = cursor.fetchone()
    if not tx:
        conn.close()
        raise HTTPException(status_code=404, detail="Transaction not found")

    amount = float(tx["amount"] or 0.0)
    tx_type = (tx["type"] or "expense").lower()
    acc_id = tx["account_id"]
    acc_name = tx["account"]

    # Revert account balance adjustment
    target_account = None
    if acc_id:
        cursor.execute("SELECT * FROM accounts WHERE id = ? AND user_id = ?", (acc_id, user["id"]))
        target_account = cursor.fetchone()

    if not target_account and acc_name:
        first_word = acc_name.strip().lower().split()[0]
        cursor.execute("SELECT * FROM accounts WHERE (LOWER(institution) LIKE ? OR LOWER(id) LIKE ?) AND user_id = ? LIMIT 1", (f"%{first_word}%", f"%{first_word}%", user["id"]))
        target_account = cursor.fetchone()

    if target_account:
        acc_dict = dict(target_account)
        current_bal = float(acc_dict.get("balance", 0.0))
        acc_type = (acc_dict.get("type") or "").lower()

        if tx_type == "expense":
            if acc_type == "credit":
                new_bal = max(0.0, current_bal - amount)
            else:
                new_bal = current_bal + amount
        else: # income
            if acc_type != "credit":
                new_bal = current_bal - amount
            else:
                new_bal = current_bal + amount

        cursor.execute("UPDATE accounts SET balance = ? WHERE id = ? AND user_id = ?", (new_bal, acc_dict["id"], user["id"]))

    cursor.execute("DELETE FROM transactions WHERE id = ? AND user_id = ?", (transaction_id, user["id"]))
    conn.commit()
    conn.close()
    return {"success": True, "message": f"Transaction {transaction_id} deleted and ledger reverted"}

@router.get("/stats")
def get_transaction_stats(month: Optional[str] = Query(None), user: Dict[str, Any] = Depends(get_current_user)):
    conn = get_db()
    cursor = conn.cursor()

    params = [user["id"]]
    where_clause = "WHERE user_id = ?"
    if month and month.lower() != "all":
        where_clause += " AND (month = ? OR date LIKE ?)"
        params.extend([month, f"%{month}%"])

    # Total Expenses
    cursor.execute(f"SELECT COALESCE(SUM(amount), 0) FROM transactions {where_clause} AND type = 'expense'", params)
    total_expense = cursor.fetchone()[0]

    # Total Income
    cursor.execute(f"SELECT COALESCE(SUM(amount), 0) FROM transactions {where_clause} AND type = 'income'", params)
    total_income = cursor.fetchone()[0]

    # Category breakdown
    cursor.execute(f"""
    SELECT category, COALESCE(SUM(amount), 0) as cat_total, COUNT(*) as tx_count
    FROM transactions
    {where_clause} AND type = 'expense'
    GROUP BY category
    ORDER BY cat_total DESC
    """, params)
    cat_rows = cursor.fetchall()

    categories = [
        {"category": r["category"], "amount": float(r["cat_total"]), "count": int(r["tx_count"])}
        for r in cat_rows
    ]

    conn.close()

    net_savings = total_income - total_expense
    savings_rate = (net_savings / total_income * 100) if total_income > 0 else 0.0

    return {
        "month": month or "All",
        "totalIncome": total_income,
        "totalExpense": total_expense,
        "netSavings": net_savings,
        "savingsRate": round(savings_rate, 1),
        "categories": categories
    }

