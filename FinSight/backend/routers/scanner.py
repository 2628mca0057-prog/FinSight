"""
FinSight Bill Scanner Router
Handles OCR simulation parsing, receipt line-item extraction, and ledger committing.
"""

from fastapi import APIRouter, HTTPException, Depends
from typing import Dict, Any, Optional
import time
from backend.db import get_db, row_to_transaction
from backend.auth import get_current_user
from backend.models import ScannerReceiptParseRequest, TransactionCreate
from backend.routers.transactions import create_transaction

router = APIRouter(prefix="/api/scanner", tags=["Scanner"])

@router.get("")
def get_scanner_state(user: Dict[str, Any] = Depends(get_current_user)):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM scanner_state WHERE user_id = ? LIMIT 1;", (user["id"],))
    row = cursor.fetchone()
    conn.close()

    if not row:
        return {
            "billsParsed": 24,
            "totalExtracted": 42890.0,
            "autoMatchRate": "98.5%"
        }

    return {
        "billsParsed": int(row["bills_parsed"]),
        "totalExtracted": float(row["total_extracted"]),
        "autoMatchRate": row["auto_match_rate"]
    }

@router.post("/parse")
def parse_receipt(payload: ScannerReceiptParseRequest):
    fname = (payload.filename or "receipt.jpg").lower()

    # Intelligent OCR simulation based on receipt name or keywords
    if "zomato" in fname or "swiggy" in fname or "food" in fname or "cafe" in fname or "starbucks" in fname:
        merchant = "Starbucks Reserve"
        category = "Food"
        amount = 540.0
        suggested_account = "ICICI Bank"
        items = [
            {"desc": "Caramel Macchiato Grande", "qty": 1, "price": 380.0},
            {"desc": "Almond Croissant", "qty": 1, "price": 160.0}
        ]
    elif "electricity" in fname or "adani" in fname or "power" in fname or "bescom" in fname:
        merchant = "Adani Electricity Mumbai"
        category = "Utilities"
        amount = 1890.0
        suggested_account = "HDFC Bank"
        items = [
            {"desc": "Residential Energy Consumption (210 kWh)", "qty": 1, "price": 1890.0}
        ]
    elif "uber" in fname or "ola" in fname or "ride" in fname or "cab" in fname:
        merchant = "Uber Premier Ride"
        category = "Commute"
        amount = 450.0
        suggested_account = "ICICI Bank"
        items = [
            {"desc": "Airport Terminal 2 Drop Ride", "qty": 1, "price": 450.0}
        ]
    else:
        # Default retail / shopping receipt
        merchant = "Croma Electronics"
        category = "Shopping"
        amount = 2499.0
        suggested_account = "HDFC Regalia Gold"
        items = [
            {"desc": "Anker 65W GaN Fast Charger", "qty": 1, "price": 2499.0}
        ]

    return {
        "filename": payload.filename,
        "merchant": merchant,
        "category": category,
        "amount": amount,
        "date": "Today, Just now",
        "suggestedAccount": suggested_account,
        "confidence": 0.992,
        "items": items,
        "taxGst": round(amount * 0.18 / 1.18, 2),
        "status": "Ready for Review"
    }

@router.post("/commit")
def commit_scanned_receipt(tx: TransactionCreate, user: Dict[str, Any] = Depends(get_current_user)):
    # 1. Create transaction via transaction router logic
    new_tx = create_transaction(tx, user=user)

    # 2. Increment scanner state for this user
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("""
    UPDATE scanner_state
    SET bills_parsed = bills_parsed + 1,
        total_extracted = total_extracted + ?,
        updated_at = CURRENT_TIMESTAMP
    WHERE user_id = ?;
    """, (float(tx.amount), user["id"]))
    conn.commit()

    cursor.execute("SELECT * FROM scanner_state WHERE user_id = ? LIMIT 1;", (user["id"],))
    st = cursor.fetchone()
    conn.close()

    return {
        "success": True,
        "transaction": new_tx,
        "scannerState": {
            "billsParsed": int(st["bills_parsed"]) if st else 1,
            "totalExtracted": float(st["total_extracted"]) if st else float(tx.amount),
            "autoMatchRate": st["auto_match_rate"] if st else "99.0%"
        }
    }

