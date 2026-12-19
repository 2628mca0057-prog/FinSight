"""
FinSight Transfers Router
Handles inter-account transfers, ledger balancing, and transfer history.
"""

from fastapi import APIRouter, HTTPException, Depends
from typing import List, Dict, Any, Optional
import time
from backend.db import get_db, row_to_transfer
from backend.auth import get_current_user
from backend.models import TransferCreate, TransferResponse

router = APIRouter(prefix="/api/transfers", tags=["Transfers"])

@router.get("", response_model=List[Dict[str, Any]])
def list_transfers(user: Dict[str, Any] = Depends(get_current_user)):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM transfers WHERE user_id = ? ORDER BY created_at DESC;", (user["id"],))
    rows = cursor.fetchall()
    conn.close()
    return [row_to_transfer(r) for r in rows]

def _resolve_transfer_account(cursor, user_id: str, account_id: Optional[str], name: str):
    if account_id:
        cursor.execute("SELECT * FROM accounts WHERE id = ? AND user_id = ? LIMIT 1", (account_id, user_id))
        row = cursor.fetchone()
        if row:
            return row

    clean_name = (name or "").strip()
    if not clean_name:
        return None

    cursor.execute("SELECT * FROM accounts WHERE LOWER(institution) = LOWER(?) AND user_id = ? LIMIT 1", (clean_name, user_id))
    row = cursor.fetchone()
    if row:
        return row

    first_word = clean_name.split()[0].lower()
    cursor.execute("SELECT * FROM accounts WHERE LOWER(institution) LIKE ? AND user_id = ? LIMIT 1", (f"%{first_word}%", user_id))
    return cursor.fetchone()


@router.post("", response_model=Dict[str, Any])
def create_transfer(transfer: TransferCreate, user: Dict[str, Any] = Depends(get_current_user)):
    import math
    amount = float(transfer.amount)
    if not math.isfinite(amount) or amount <= 0:
        raise HTTPException(status_code=400, detail="Transfer amount must be greater than zero.")

    from_name = (transfer.fromName or "").strip()
    to_name = (transfer.toName or "").strip()
    if not from_name or not to_name:
        raise HTTPException(status_code=400, detail="Both source and destination accounts are required.")

    conn = get_db()
    cursor = conn.cursor()

    src = _resolve_transfer_account(cursor, user["id"], transfer.fromAccountId, from_name)
    dest = _resolve_transfer_account(cursor, user["id"], transfer.toAccountId, to_name)

    if not src:
        conn.close()
        raise HTTPException(status_code=404, detail=f"Source account '{from_name}' not found.")
    if not dest:
        conn.close()
        raise HTTPException(status_code=404, detail=f"Destination account '{to_name}' not found.")

    if src["id"] == dest["id"] or from_name.lower() == to_name.lower():
        conn.close()
        raise HTTPException(status_code=400, detail="Source and destination accounts cannot be the same.")

    if (src["type"] or "").lower() == "credit":
        conn.close()
        raise HTTPException(status_code=400, detail="Cannot transfer funds out of a credit card account.")

    src_current = float(src["balance"] or 0.0)
    if src_current < amount:
        conn.close()
        raise HTTPException(
            status_code=400,
            detail=f"Insufficient funds in {src['institution']}. Available: ₹{src_current:,.2f}."
        )

    src_bal = src_current - amount
    dest_type = (dest["type"] or "").lower()
    if dest_type == "credit":
        dest_bal = max(0.0, float(dest["balance"] or 0.0) - amount)
    else:
        dest_bal = float(dest["balance"] or 0.0) + amount

    t_id = f"TXN-{int(time.time() * 1000) % 100000}"
    t_date = transfer.date or "Just now"

    cursor.execute("UPDATE accounts SET balance = ? WHERE id = ? AND user_id = ?", (src_bal, src["id"], user["id"]))
    cursor.execute("UPDATE accounts SET balance = ? WHERE id = ? AND user_id = ?", (dest_bal, dest["id"], user["id"]))
    cursor.execute("""
    INSERT INTO transfers (id, from_name, to_name, amount, date, status, user_id)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    """, (t_id, src["institution"], dest["institution"], amount, t_date, transfer.status or "Completed", user["id"]))

    conn.commit()

    cursor.execute("SELECT * FROM transfers WHERE id = ? AND user_id = ?", (t_id, user["id"]))
    row = cursor.fetchone()
    conn.close()
    return row_to_transfer(row)

@router.delete("")
def clear_transfers(user: Dict[str, Any] = Depends(get_current_user)):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("DELETE FROM transfers WHERE user_id = ?;", (user["id"],))
    conn.commit()
    conn.close()
    return {"success": True, "message": "Transfer history cleared"}

