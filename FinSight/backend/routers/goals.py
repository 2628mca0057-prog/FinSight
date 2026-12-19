"""
FinSight Goals Router
Handles goal lifecycle, progress tracking, contributions, and account deductions.
"""

from fastapi import APIRouter, HTTPException, Depends
from typing import List, Dict, Any
import time
from backend.db import get_db, row_to_goal
from backend.auth import get_current_user
from backend.models import GoalCreate, GoalUpdate, GoalContribute, GoalResponse

router = APIRouter(prefix="/api/goals", tags=["Goals"])

@router.get("", response_model=List[Dict[str, Any]])
def list_goals(user: Dict[str, Any] = Depends(get_current_user)):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM goals WHERE user_id = ? ORDER BY created_at ASC;", (user["id"],))
    rows = cursor.fetchall()
    conn.close()
    return [row_to_goal(r) for r in rows]

@router.post("", response_model=Dict[str, Any])
def create_goal(goal: GoalCreate, user: Dict[str, Any] = Depends(get_current_user)):
    conn = get_db()
    cursor = conn.cursor()

    goal_id = goal.id or f"goal-{int(time.time() * 1000)}"
    created_date = goal.createdDate or time.strftime("%Y-%m-%d")

    cursor.execute("""
    INSERT INTO goals (
        id, name, category, icon, color, target_amount, current_amount,
        target_date, created_date, description, user_id
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    """, (
        goal_id,
        goal.name,
        goal.category or "General",
        goal.icon or "🎯",
        goal.color or "teal",
        float(goal.targetAmount),
        float(goal.currentAmount or 0.0),
        goal.targetDate or "2027-12-31",
        created_date,
        goal.description or "",
        user["id"]
    ))
    conn.commit()

    cursor.execute("SELECT * FROM goals WHERE id = ? AND user_id = ?", (goal_id, user["id"]))
    row = cursor.fetchone()
    conn.close()
    return row_to_goal(row)

@router.put("/{goal_id}", response_model=Dict[str, Any])
def update_goal(goal_id: str, updates: GoalUpdate, user: Dict[str, Any] = Depends(get_current_user)):
    conn = get_db()
    cursor = conn.cursor()

    cursor.execute("SELECT * FROM goals WHERE id = ? AND user_id = ?", (goal_id, user["id"]))
    existing = cursor.fetchone()
    if not existing:
        conn.close()
        raise HTTPException(status_code=404, detail="Goal not found")

    fields = []
    params = []

    if updates.name is not None:
        fields.append("name = ?")
        params.append(updates.name)
    if updates.category is not None:
        fields.append("category = ?")
        params.append(updates.category)
    if updates.icon is not None:
        fields.append("icon = ?")
        params.append(updates.icon)
    if updates.color is not None:
        fields.append("color = ?")
        params.append(updates.color)
    if updates.targetAmount is not None:
        fields.append("target_amount = ?")
        params.append(float(updates.targetAmount))
    if updates.currentAmount is not None:
        fields.append("current_amount = ?")
        params.append(float(updates.currentAmount))
    if updates.targetDate is not None:
        fields.append("target_date = ?")
        params.append(updates.targetDate)
    if updates.description is not None:
        fields.append("description = ?")
        params.append(updates.description)

    if fields:
        params.extend([goal_id, user["id"]])
        query = f"UPDATE goals SET {', '.join(fields)} WHERE id = ? AND user_id = ?"
        cursor.execute(query, params)
        conn.commit()

    cursor.execute("SELECT * FROM goals WHERE id = ? AND user_id = ?", (goal_id, user["id"]))
    row = cursor.fetchone()
    conn.close()
    return row_to_goal(row)

@router.delete("/{goal_id}")
def delete_goal(goal_id: str, user: Dict[str, Any] = Depends(get_current_user)):
    conn = get_db()
    cursor = conn.cursor()

    cursor.execute("SELECT * FROM goals WHERE id = ? AND user_id = ?", (goal_id, user["id"]))
    if not cursor.fetchone():
        conn.close()
        raise HTTPException(status_code=404, detail="Goal not found")

    cursor.execute("DELETE FROM goals WHERE id = ? AND user_id = ?", (goal_id, user["id"]))
    cursor.execute("DELETE FROM goal_contributions WHERE goal_id = ? AND user_id = ?", (goal_id, user["id"]))
    conn.commit()
    conn.close()
    return {"success": True, "message": f"Goal {goal_id} deleted"}

@router.post("/{goal_id}/contribute", response_model=Dict[str, Any])
def contribute_to_goal(goal_id: str, payload: GoalContribute, user: Dict[str, Any] = Depends(get_current_user)):
    conn = get_db()
    cursor = conn.cursor()

    cursor.execute("SELECT * FROM goals WHERE id = ? AND user_id = ?", (goal_id, user["id"]))
    goal = cursor.fetchone()
    if not goal:
        conn.close()
        raise HTTPException(status_code=404, detail="Goal not found")

    amount = float(payload.amount)
    if amount <= 0:
        conn.close()
        raise HTTPException(status_code=400, detail="Contribution amount must be positive")

    new_curr = float(goal["current_amount"] or 0.0) + amount
    cursor.execute("UPDATE goals SET current_amount = ? WHERE id = ? AND user_id = ?", (new_curr, goal_id, user["id"]))

    # Record in goal_contributions table
    cid = f"gc-{int(time.time() * 1000)}"
    c_date = "Just now"
    account_name = payload.account or "Liquid Funds"

    cursor.execute("""
    INSERT INTO goal_contributions (id, goal_id, goal_name, amount, date, account, user_id)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    """, (cid, goal_id, goal["name"], amount, c_date, account_name, user["id"]))

    # Deduct from bank account balance if recognized
    first_word = account_name.split()[0].lower()
    cursor.execute("SELECT * FROM accounts WHERE LOWER(institution) LIKE ? AND balance >= ? AND user_id = ? LIMIT 1", (f"%{first_word}%", amount, user["id"]))
    acc = cursor.fetchone()
    if acc:
        new_acc_bal = float(acc["balance"]) - amount
        cursor.execute("UPDATE accounts SET balance = ? WHERE id = ? AND user_id = ?", (new_acc_bal, acc["id"], user["id"]))

    conn.commit()

    cursor.execute("SELECT * FROM goals WHERE id = ? AND user_id = ?", (goal_id, user["id"]))
    updated_goal = cursor.fetchone()
    conn.close()
    return row_to_goal(updated_goal)

@router.get("/contributions")
def list_contributions(user: Dict[str, Any] = Depends(get_current_user)):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM goal_contributions WHERE user_id = ? ORDER BY created_at DESC;", (user["id"],))
    rows = cursor.fetchall()
    conn.close()
    return [
        {
            "id": r["id"],
            "goalId": r["goal_id"],
            "goalName": r["goal_name"],
            "amount": float(r["amount"]),
            "date": r["date"],
            "account": r["account"]
        }
        for r in rows
    ]

