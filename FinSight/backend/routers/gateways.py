"""
FinSight Gateways & Sync Stream Router
Handles gateway integration states, webhooks, and live sync stream feeds.
"""

from fastapi import APIRouter, HTTPException, Depends
from typing import List, Dict, Any
import time
from backend.db import get_db, row_to_gateway, row_to_sync_stream
from backend.auth import get_current_user
from backend.models import GatewayResponse, GatewayToggle, SyncStreamItem

router = APIRouter(prefix="/api/gateways", tags=["Gateways"])

@router.get("", response_model=List[Dict[str, Any]])
def list_gateways(user: Dict[str, Any] = Depends(get_current_user)):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM gateways WHERE user_id = ? ORDER BY created_at ASC;", (user["id"],))
    rows = cursor.fetchall()
    conn.close()
    return [row_to_gateway(r) for r in rows]

@router.post("/{gateway_id}/toggle", response_model=Dict[str, Any])
def toggle_gateway(gateway_id: str, user: Dict[str, Any] = Depends(get_current_user)):
    conn = get_db()
    cursor = conn.cursor()

    cursor.execute("SELECT * FROM gateways WHERE id = ? AND user_id = ?", (gateway_id, user["id"]))
    gw = cursor.fetchone()
    if not gw:
        conn.close()
        raise HTTPException(status_code=404, detail="Gateway not found")

    cur_status = gw["status"]
    new_status = "Paused" if cur_status in ("Connected", "Active") else "Connected"

    cursor.execute("UPDATE gateways SET status = ? WHERE id = ? AND user_id = ?", (new_status, gateway_id, user["id"]))
    conn.commit()

    cursor.execute("SELECT * FROM gateways WHERE id = ? AND user_id = ?", (gateway_id, user["id"]))
    updated = cursor.fetchone()
    conn.close()
    return row_to_gateway(updated)

@router.get("/stream", response_model=List[Dict[str, Any]])
def list_sync_stream(user: Dict[str, Any] = Depends(get_current_user)):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM sync_stream WHERE user_id = ? ORDER BY created_at DESC;", (user["id"],))
    rows = cursor.fetchall()
    conn.close()
    return [row_to_sync_stream(r) for r in rows]

@router.post("/stream", response_model=Dict[str, Any])
def add_sync_stream_event(item: SyncStreamItem, user: Dict[str, Any] = Depends(get_current_user)):
    conn = get_db()
    cursor = conn.cursor()

    str_id = item.id or f"str-{int(time.time() * 1000)}"

    cursor.execute("""
    INSERT INTO sync_stream (id, time, gateway, title, status, amount, user_id)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    """, (str_id, item.time, item.gateway, item.title, item.status, item.amount, user["id"]))
    conn.commit()

    cursor.execute("SELECT * FROM sync_stream WHERE id = ? AND user_id = ?", (str_id, user["id"]))
    row = cursor.fetchone()
    conn.close()
    return row_to_sync_stream(row)

