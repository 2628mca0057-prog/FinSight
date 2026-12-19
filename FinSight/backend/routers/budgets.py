"""
Monthly Category Budgets Router
Manages per-user monthly budget allocations, thresholds, and custom expense categories.
"""

import re
from typing import List
from fastapi import APIRouter, Depends, HTTPException

from backend.db import get_db, row_to_budget, seed_default_budgets_for_user
from backend.models import BudgetUpsert, BudgetBulkSave, BudgetResponse
from backend.auth import get_current_user

router = APIRouter(prefix="/api/budgets", tags=["Budgets"])


def _slugify(value: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", (value or "").strip().lower()).strip("-")
    return slug or "custom"


@router.get("", response_model=List[BudgetResponse])
def get_budgets(user: dict = Depends(get_current_user)):
    """Fetch all monthly category budgets for the signed-in user."""
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute(
        "SELECT * FROM budgets WHERE user_id = ? ORDER BY created_at ASC, id ASC;",
        (user["id"],),
    )
    rows = cursor.fetchall()
    if not rows:
        seed_default_budgets_for_user(cursor, user["id"])
        conn.commit()
        cursor.execute(
            "SELECT * FROM budgets WHERE user_id = ? ORDER BY created_at ASC, id ASC;",
            (user["id"],),
        )
        rows = cursor.fetchall()
    result = [row_to_budget(r) for r in rows]
    conn.close()
    return result


@router.post("", response_model=BudgetResponse)
def upsert_budget(payload: BudgetUpsert, user: dict = Depends(get_current_user)):
    """Create or update a single category's monthly budget limit."""
    category = (payload.category or "").strip()
    if not category:
        raise HTTPException(status_code=400, detail="Category name cannot be empty.")

    label = (payload.label or "").strip() or category
    icon = (payload.icon or "").strip() or "💳"
    limit = max(0.0, float(payload.monthlyLimit))
    threshold = max(10, min(100, int(payload.alertThreshold or 85)))

    conn = get_db()
    cursor = conn.cursor()

    cursor.execute(
        "SELECT id FROM budgets WHERE user_id = ? AND LOWER(category) = LOWER(?);",
        (user["id"], category),
    )
    existing = cursor.fetchone()

    if existing:
        budget_id = existing["id"]
        cursor.execute(
            """
            UPDATE budgets
            SET category = ?, label = ?, icon = ?, monthly_limit = ?, alert_threshold = ?
            WHERE id = ? AND user_id = ?;
            """,
            (category, label, icon, limit, threshold, budget_id, user["id"]),
        )
    else:
        budget_id = payload.id or f"bdg-{user['id']}-{_slugify(category)}"
        cursor.execute(
            """
            INSERT OR REPLACE INTO budgets (id, category, label, icon, monthly_limit, alert_threshold, user_id)
            VALUES (?, ?, ?, ?, ?, ?, ?);
            """,
            (budget_id, category, label, icon, limit, threshold, user["id"]),
        )

    conn.commit()
    cursor.execute("SELECT * FROM budgets WHERE id = ? AND user_id = ?;", (budget_id, user["id"]))
    row = cursor.fetchone()
    conn.close()
    return row_to_budget(row)


@router.put("/bulk", response_model=List[BudgetResponse])
def save_budgets_bulk(payload: BudgetBulkSave, user: dict = Depends(get_current_user)):
    """Update multiple category monthly budgets at once."""
    conn = get_db()
    cursor = conn.cursor()

    for item in payload.budgets:
        category = (item.category or "").strip()
        if not category:
            continue
        label = (item.label or "").strip() or category
        icon = (item.icon or "").strip() or "💳"
        limit = max(0.0, float(item.monthlyLimit))
        threshold = max(10, min(100, int(item.alertThreshold or 85)))

        cursor.execute(
            "SELECT id FROM budgets WHERE user_id = ? AND LOWER(category) = LOWER(?);",
            (user["id"], category),
        )
        existing = cursor.fetchone()
        if existing:
            budget_id = existing["id"]
            cursor.execute(
                """
                UPDATE budgets
                SET category = ?, label = ?, icon = ?, monthly_limit = ?, alert_threshold = ?
                WHERE id = ? AND user_id = ?;
                """,
                (category, label, icon, limit, threshold, budget_id, user["id"]),
            )
        else:
            budget_id = item.id or f"bdg-{user['id']}-{_slugify(category)}"
            cursor.execute(
                """
                INSERT OR REPLACE INTO budgets (id, category, label, icon, monthly_limit, alert_threshold, user_id)
                VALUES (?, ?, ?, ?, ?, ?, ?);
                """,
                (budget_id, category, label, icon, limit, threshold, user["id"]),
            )

    conn.commit()
    cursor.execute(
        "SELECT * FROM budgets WHERE user_id = ? ORDER BY created_at ASC, id ASC;",
        (user["id"],),
    )
    rows = cursor.fetchall()
    conn.close()
    return [row_to_budget(r) for r in rows]


@router.delete("/{budget_id}")
def delete_budget(budget_id: str, user: dict = Depends(get_current_user)):
    """Remove a category budget allocation."""
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute(
        "DELETE FROM budgets WHERE id = ? AND user_id = ?;",
        (budget_id, user["id"]),
    )
    deleted = cursor.rowcount
    conn.commit()
    conn.close()
    if deleted == 0:
        raise HTTPException(status_code=404, detail="Budget category not found.")
    return {"status": "deleted", "id": budget_id}
