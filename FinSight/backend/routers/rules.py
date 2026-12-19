"""
FinSight Classification Rules Router
Handles auto-categorization rule definitions, rule toggles, and live text matching.
"""

from fastapi import APIRouter, HTTPException, Depends
from typing import List, Dict, Any
import json
import time
from backend.db import get_db, row_to_rule
from backend.auth import get_current_user
from backend.models import RuleCreate, RuleResponse, RuleTestRequest, RuleTestResponse

router = APIRouter(prefix="/api/rules", tags=["Rules"])

@router.get("", response_model=List[Dict[str, Any]])
def list_rules(user: Dict[str, Any] = Depends(get_current_user)):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM rules WHERE user_id = ? ORDER BY created_at ASC;", (user["id"],))
    rows = cursor.fetchall()
    conn.close()
    return [row_to_rule(r) for r in rows]

@router.post("", response_model=Dict[str, Any])
def create_rule(rule: RuleCreate, user: Dict[str, Any] = Depends(get_current_user)):
    conn = get_db()
    cursor = conn.cursor()

    rule_id = rule.id or f"rule-{int(time.time() * 1000)}"
    kw_json = json.dumps([k.strip().lower() for k in rule.keywords if k.strip()])

    cursor.execute("""
    INSERT INTO rules (id, name, category, icon, keywords, confidence, active, matches, user_id)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    """, (
        rule_id,
        rule.name,
        rule.category,
        rule.icon or "🏷️",
        kw_json,
        rule.confidence or "99.0%",
        1 if rule.active else 0,
        rule.matches or 0,
        user["id"]
    ))
    conn.commit()

    cursor.execute("SELECT * FROM rules WHERE id = ? AND user_id = ?", (rule_id, user["id"]))
    row = cursor.fetchone()
    conn.close()
    return row_to_rule(row)

@router.post("/{rule_id}/toggle", response_model=Dict[str, Any])
def toggle_rule(rule_id: str, user: Dict[str, Any] = Depends(get_current_user)):
    conn = get_db()
    cursor = conn.cursor()

    cursor.execute("SELECT * FROM rules WHERE id = ? AND user_id = ?", (rule_id, user["id"]))
    r = cursor.fetchone()
    if not r:
        conn.close()
        raise HTTPException(status_code=404, detail="Rule not found")

    new_val = 0 if r["active"] else 1
    cursor.execute("UPDATE rules SET active = ? WHERE id = ? AND user_id = ?", (new_val, rule_id, user["id"]))
    conn.commit()

    cursor.execute("SELECT * FROM rules WHERE id = ? AND user_id = ?", (rule_id, user["id"]))
    updated = cursor.fetchone()
    conn.close()
    return row_to_rule(updated)

@router.delete("/{rule_id}")
def delete_rule(rule_id: str, user: Dict[str, Any] = Depends(get_current_user)):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT id FROM rules WHERE id = ? AND user_id = ?", (rule_id, user["id"]))
    if not cursor.fetchone():
        conn.close()
        raise HTTPException(status_code=404, detail="Rule not found")

    cursor.execute("DELETE FROM rules WHERE id = ? AND user_id = ?", (rule_id, user["id"]))
    conn.commit()
    conn.close()
    return {"success": True, "message": f"Rule {rule_id} deleted"}

@router.post("/test", response_model=RuleTestResponse)
def test_classification(payload: RuleTestRequest, user: Dict[str, Any] = Depends(get_current_user)):
    conn = get_db()
    cursor = conn.cursor()

    text_lower = payload.text.strip().lower()
    cursor.execute("SELECT * FROM rules WHERE user_id = ? AND active = 1 ORDER BY matches DESC;", (user["id"],))
    rules = cursor.fetchall()

    matched_rule = None
    matched_kw = None

    for r in rules:
        try:
            kw_list = json.loads(r["keywords"])
        except Exception:
            kw_list = [k.strip().lower() for k in str(r["keywords"]).split(",")]

        for kw in kw_list:
            if kw and kw in text_lower:
                matched_rule = r
                matched_kw = kw
                break
        if matched_rule:
            break

    if matched_rule:
        # Increment matches counter
        cursor.execute("UPDATE rules SET matches = matches + 1 WHERE id = ? AND user_id = ?", (matched_rule["id"], user["id"]))
        conn.commit()
        conn.close()
        return RuleTestResponse(
            matched=True,
            category=matched_rule["category"],
            ruleName=matched_rule["name"],
            matchedKeyword=matched_kw
        )

    conn.close()
    return RuleTestResponse(
        matched=False,
        category="General",
        ruleName=None,
        matchedKeyword=None
    )

