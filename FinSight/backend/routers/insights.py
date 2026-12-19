"""
FinSight AI Insights Router
Handles smart financial health heuristics, dismissals, and recommendation execution.
"""

from fastapi import APIRouter, HTTPException, Depends
from typing import List, Dict, Any
from backend.db import get_db, row_to_insight
from backend.auth import get_current_user
from backend.models import InsightResponse

router = APIRouter(prefix="/api/insights", tags=["Insights"])

@router.get("", response_model=List[Dict[str, Any]])
def list_insights(user: Dict[str, Any] = Depends(get_current_user)):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM insights WHERE user_id = ? AND dismissed = 0 ORDER BY created_at ASC;", (user["id"],))
    rows = cursor.fetchall()
    conn.close()
    return [row_to_insight(r) for r in rows]

@router.post("/{insight_id}/dismiss")
def dismiss_insight(insight_id: str, user: Dict[str, Any] = Depends(get_current_user)):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT id FROM insights WHERE id = ? AND user_id = ?", (insight_id, user["id"]))
    if not cursor.fetchone():
        conn.close()
        raise HTTPException(status_code=404, detail="Insight not found")

    cursor.execute("UPDATE insights SET dismissed = 1 WHERE id = ? AND user_id = ?", (insight_id, user["id"]))
    conn.commit()
    conn.close()
    return {"success": True, "message": f"Insight {insight_id} dismissed"}

@router.post("/{insight_id}/apply")
def apply_insight(insight_id: str, user: Dict[str, Any] = Depends(get_current_user)):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM insights WHERE id = ? AND user_id = ?", (insight_id, user["id"]))
    row = cursor.fetchone()
    if not row:
        conn.close()
        raise HTTPException(status_code=404, detail="Insight not found")

    # If it's auto-sweep, update ICICI account status
    if "auto-sweep" in (row["title"] or "").lower() or "sweep" in (row["action_toast"] or "").lower():
        cursor.execute("UPDATE accounts SET status_text = '● Auto-Sweep Active (6.8%)', status_class = 'live' WHERE id = 'icici-privilege' AND user_id = ?", (user["id"],))

    cursor.execute("UPDATE insights SET dismissed = 1 WHERE id = ? AND user_id = ?", (insight_id, user["id"]))
    conn.commit()
    conn.close()

    return {
        "success": True,
        "actionToast": row["action_toast"] or "Recommendation applied successfully!"
    }

@router.post("/reset")
def reset_insights(user: Dict[str, Any] = Depends(get_current_user)):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("UPDATE insights SET dismissed = 0 WHERE user_id = ?;", (user["id"],))
    conn.commit()
    cursor.execute("SELECT * FROM insights WHERE user_id = ? ORDER BY created_at ASC;", (user["id"],))
    rows = cursor.fetchall()
    conn.close()
    return {"success": True, "insights": [row_to_insight(r) for r in rows]}

