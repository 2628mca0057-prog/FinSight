"""
FinSight Transfers Router
Handles inter-account transfers, ledger balancing, and transfer history.
"""

from fastapi import APIRouter, HTTPException, Depends
from typing import List, Dict, Any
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

@router.post("", response_model=Dict[str, Any])
def create_transfer(transfer: TransferCreate, user: Dict[str, Any] = Depends(get_current_user)):
    conn = get_db()
    cursor = conn.cursor()

    t_id = f"TXN-{int(time.time() * 1000) % 100000}"
    amount = float(transfer.amount)
    t_date = transfer.date or "Just now"

    # Insert transfer record
    cursor.execute("""
    INSERT INTO transfers (id, from_name, to_name, amount, date, status, user_id)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    """, (t_id, transfer.fromName, transfer.toName, amount, t_date, transfer.status or "Completed", user["id"]))

    # Balance adjustment on accounts table for this user
    from_word = transfer.fromName.split()[0].lower()
    to_word = transfer.toName.split()[0].lower()

    # Deduct from source
    cursor.execute("SELECT * FROM accounts WHERE LOWER(institution) LIKE ? AND user_id = ? LIMIT 1", (f"%{from_word}%", user["id"]))
    src = cursor.fetchone()
    if src:
        src_bal = float(src["balance"]) - amount
        cursor.execute("UPDATE accounts SET balance = ? WHERE id = ? AND user_id = ?", (src_bal, src["id"], user["id"]))

    # Add to destination
    cursor.execute("SELECT * FROM accounts WHERE LOWER(institution) LIKE ? AND user_id = ? LIMIT 1", (f"%{to_word}%", user["id"]))
    dest = cursor.fetchone()
    if dest:
        dest_type = (dest["type"] or "").lower()
        if dest_type == "credit":
            dest_bal = max(0.0, float(dest["balance"]) - amount)
        else:
            dest_bal = float(dest["balance"]) + amount
        cursor.execute("UPDATE accounts SET balance = ? WHERE id = ? AND user_id = ?", (dest_bal, dest["id"], user["id"]))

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

