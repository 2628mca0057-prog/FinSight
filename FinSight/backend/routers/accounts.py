"""
FinSight Accounts Router
Handles accounts listing, addition, deletion, masking, sync simulation, and net worth summary.
"""

from fastapi import APIRouter, HTTPException, Depends
from typing import List, Dict, Any
from backend.db import get_db, row_to_account
from backend.auth import get_current_user
from backend.models import AccountCreate, AccountResponse

router = APIRouter(prefix="/api/accounts", tags=["Accounts"])

@router.get("", response_model=List[Dict[str, Any]])
def list_accounts(user: Dict[str, Any] = Depends(get_current_user)):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM accounts WHERE user_id = ? ORDER BY created_at ASC;", (user["id"],))
    rows = cursor.fetchall()
    conn.close()
    return [row_to_account(r) for r in rows]

@router.post("", response_model=Dict[str, Any])
def create_account(account: AccountCreate, user: Dict[str, Any] = Depends(get_current_user)):
    conn = get_db()
    cursor = conn.cursor()
    acc_id = account.id or f"acc-{int(__import__('time').time() * 1000)}"

    cursor.execute("""
    INSERT INTO accounts (
        id, institution, logo_text, type, sub_type, account_number, full_number,
        is_masked, balance, credit_limit, status_text, status_class, card_class,
        footer_left, footer_right, raw_code, is_custom, user_id
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    """, (
        acc_id,
        account.institution,
        account.logoText or account.institution.upper(),
        account.type,
        account.subType or f"{account.institution} Account",
        account.accountNumber or "•••• •••• •••• 0000",
        account.fullNumber or account.accountNumber or "•••• •••• •••• 0000",
        1 if account.isMasked else 0,
        float(account.balance),
        float(account.creditLimit or 0.0),
        account.statusText or "● Live Sync",
        account.statusClass or "live",
        account.cardClass or ("card-custom" if account.isCustom else "card-hdfc"),
        account.footerLeft or "Active Account",
        account.footerRight or "Synced",
        account.rawCode or "",
        1 if account.isCustom else 0,
        user["id"]
    ))
    conn.commit()

    cursor.execute("SELECT * FROM accounts WHERE id = ? AND user_id = ?", (acc_id, user["id"]))
    row = cursor.fetchone()
    conn.close()
    return row_to_account(row)

@router.delete("/{account_id}")
def delete_account(account_id: str, user: Dict[str, Any] = Depends(get_current_user)):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM accounts WHERE id = ? AND user_id = ?", (account_id, user["id"]))
    row = cursor.fetchone()
    if not row:
        conn.close()
        raise HTTPException(status_code=404, detail="Account not found")

    cursor.execute("DELETE FROM accounts WHERE id = ? AND user_id = ?", (account_id, user["id"]))
    conn.commit()
    conn.close()
    return {"success": True, "message": f"Account {account_id} deleted"}

@router.post("/{account_id}/toggle-mask")
def toggle_mask(account_id: str, user: Dict[str, Any] = Depends(get_current_user)):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT is_masked FROM accounts WHERE id = ? AND user_id = ?", (account_id, user["id"]))
    row = cursor.fetchone()
    if not row:
        conn.close()
        raise HTTPException(status_code=404, detail="Account not found")

    new_val = 0 if row["is_masked"] else 1
    cursor.execute("UPDATE accounts SET is_masked = ? WHERE id = ? AND user_id = ?", (new_val, account_id, user["id"]))
    conn.commit()

    cursor.execute("SELECT * FROM accounts WHERE id = ? AND user_id = ?", (account_id, user["id"]))
    updated = cursor.fetchone()
    conn.close()
    return row_to_account(updated)

@router.post("/sync")
def sync_accounts(user: Dict[str, Any] = Depends(get_current_user)):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("UPDATE accounts SET status_text = '● Live Sync', status_class = 'live' WHERE user_id = ?;", (user["id"],))
    conn.commit()
    cursor.execute("SELECT * FROM accounts WHERE user_id = ? ORDER BY created_at ASC;", (user["id"],))
    rows = cursor.fetchall()
    conn.close()
    return {
        "success": True,
        "message": "All connected banking gateways and demat ledgers synchronized.",
        "accounts": [row_to_account(r) for r in rows]
    }

@router.get("/summary")
def get_accounts_summary(user: Dict[str, Any] = Depends(get_current_user)):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM accounts WHERE user_id = ?;", (user["id"],))
    rows = cursor.fetchall()
    conn.close()

    liquid_cash = 0.0
    investments = 0.0
    credit_dues = 0.0

    for r in rows:
        b = float(r["balance"] or 0.0)
        t = (r["type"] or "").lower()
        if t == "demat":
            investments += b
        elif t == "credit":
            credit_dues += b
        else: # bank, cash, wallet
            liquid_cash += b

    net_worth = liquid_cash + investments - credit_dues

    return {
        "netWorth": net_worth,
        "liquidCash": liquid_cash,
        "investments": investments,
        "creditDues": credit_dues,
        "totalAccounts": len(rows)
    }

