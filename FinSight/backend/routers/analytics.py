"""
FinSight Analytics & Projections Router
Handles historical trajectory, dynamic category spending distribution,
corpus projections, and financial audit export.
"""

from fastapi import APIRouter, HTTPException, Query, Depends
from fastapi.responses import PlainTextResponse
from typing import Dict, Any, Optional
from datetime import datetime
from backend.db import get_db
from backend.auth import get_current_user
from backend.models import AnalyticsTargets

router = APIRouter(prefix="/api/analytics", tags=["Analytics"])

@router.get("")
def get_analytics_summary(
    timeframe: Optional[str] = Query("1Y", description="Timeframe (6M, 1Y, YTD)"),
    user: Dict[str, Any] = Depends(get_current_user)
):
    conn = get_db()
    cursor = conn.cursor()

    is_demo = user["id"] == "user-nikhil-demo"

    # Targets
    cursor.execute("SELECT * FROM analytics_targets WHERE user_id = ? LIMIT 1;", (user["id"],))
    target_row = cursor.fetchone()
    if target_row:
        targets = {
            "projectedCorpus": float(target_row["projected_corpus"] or 0.0),
            "targetDate": target_row["target_date"] or "—",
            "emergencyMonths": float(target_row["emergency_months"] or 0.0)
        }
    elif is_demo:
        targets = {"projectedCorpus": 985000.0, "targetDate": "Dec 2026", "emergencyMonths": 15.1}
    else:
        targets = {"projectedCorpus": 0.0, "targetDate": "—", "emergencyMonths": 0.0}

    # Dynamic Category Distribution from transactions
    cursor.execute("""
    SELECT category, COALESCE(SUM(amount), 0) as cat_total, COUNT(*) as count
    FROM transactions
    WHERE user_id = ? AND type = 'expense'
    GROUP BY category
    ORDER BY cat_total DESC;
    """, (user["id"],))
    cat_rows = cursor.fetchall()
    raw_total_spent = sum(float(r["cat_total"]) for r in cat_rows)
    total_spent = raw_total_spent or 1.0

    category_distribution = []
    category_palette = {
        "Food": {"pct": "34%", "color": "var(--accent-teal)"},
        "Shopping": {"pct": "26%", "color": "var(--accent-pink)"},
        "Investments": {"pct": "22%", "color": "var(--accent-purple)"},
        "Utilities": {"pct": "12%", "color": "var(--accent-orange)"},
        "Commute": {"pct": "6%", "color": "var(--accent-cyan)"},
        "Entertainment": {"pct": "4%", "color": "#eab308"}
    }

    for r in cat_rows:
        c_name = r["category"]
        c_amt = float(r["cat_total"])
        pct_val = round((c_amt / total_spent) * 100, 1)
        meta = category_palette.get(c_name, {"color": "var(--accent-teal)"})
        category_distribution.append({
            "category": c_name,
            "amount": c_amt,
            "percentage": f"{pct_val}%",
            "color": meta.get("color", "var(--accent-teal)"),
            "count": int(r["count"])
        })

    # Accounts summary for emergency runway and net worth
    cursor.execute("SELECT balance, type FROM accounts WHERE user_id = ?;", (user["id"],))
    accounts = cursor.fetchall()
    liquid_cash = sum(float(a["balance"]) for a in accounts if a["type"] in ("bank", "cash"))
    investments = sum(float(a["balance"]) for a in accounts if a["type"] == "demat")
    credit_dues = sum(float(a["balance"]) for a in accounts if a["type"] == "credit")
    net_worth = liquid_cash + investments - credit_dues

    monthly_burn = (raw_total_spent / 2.0) if raw_total_spent > 0 else (28000.0 if is_demo else 0.0)
    emergency_runway_months = round(liquid_cash / monthly_burn, 1) if monthly_burn > 0 else (15.1 if is_demo else 0.0)

    # Dynamic Rolling Monthly Trajectory dataset synced to current calendar
    hist_traj = {
        "Jan": {"income": 62000, "expense": 28000},
        "Feb": {"income": 65000, "expense": 29500},
        "Mar": {"income": 65000, "expense": 27800},
        "Apr": {"income": 68000, "expense": 34500},
        "May": {"income": 68000, "expense": 30000},
        "Jun": {"income": 65000, "expense": 27800},
        "Jul": {"income": 68000, "expense": 34500},
        "Aug": {"income": 68000, "expense": 29400},
        "Sep": {"income": 74000, "expense": 28410},
        "Oct": {"income": 76000, "expense": 32650},
        "Nov": {"income": 72500, "expense": 29800},
        "Dec": {"income": 81000, "expense": 31400}
    }
    now = datetime.now()
    month_count = 12 if timeframe == "1Y" else 6
    trajectory = []
    is_demo = user["id"] == "user-nikhil-demo"
    for offset in range(month_count - 1, -1, -1):
        m = now.month - offset
        y = now.year
        while m <= 0:
            m += 12
            y -= 1
        mk = datetime(y, m, 1).strftime("%b")
        cursor.execute("""
        SELECT
            COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0) as inc,
            COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) as exp
        FROM transactions
        WHERE user_id = ? AND (month = ? OR date LIKE ?);
        """, (user["id"], mk, f"%{mk}%"))
        agg = cursor.fetchone()
        inc = float(agg["inc"] or 0.0)
        exp = float(agg["exp"] or 0.0)
        if is_demo and mk in hist_traj:
            inc = inc if inc > 0 else hist_traj[mk]["income"]
            exp = exp if exp > 0 else hist_traj[mk]["expense"]
        trajectory.append({
            "month": mk,
            "income": inc,
            "expense": exp,
            "savings": inc - exp
        })

    conn.close()

    return {
        "timeframe": timeframe,
        "netWorth": net_worth,
        "liquidCash": liquid_cash,
        "investments": investments,
        "creditDues": credit_dues,
        "emergencyRunwayMonths": emergency_runway_months,
        "targets": targets,
        "categoryDistribution": category_distribution,
        "trajectory": trajectory
    }

@router.post("/targets")
def update_analytics_targets(targets: AnalyticsTargets, user: Dict[str, Any] = Depends(get_current_user)):
    conn = get_db()
    cursor = conn.cursor()

    cursor.execute("""
    UPDATE analytics_targets
    SET projected_corpus = ?, target_date = ?, emergency_months = ?, updated_at = CURRENT_TIMESTAMP
    WHERE user_id = ?;
    """, (
        float(targets.projectedCorpus or 985000.0),
        targets.targetDate or "Dec 2026",
        float(targets.emergencyMonths or 15.1),
        user["id"]
    ))
    conn.commit()

    cursor.execute("SELECT * FROM analytics_targets WHERE user_id = ? LIMIT 1;", (user["id"],))
    updated = cursor.fetchone()
    conn.close()

    return {
        "success": True,
        "targets": {
            "projectedCorpus": float(updated["projected_corpus"]) if updated else 985000.0,
            "targetDate": updated["target_date"] if updated else "Dec 2026",
            "emergencyMonths": float(updated["emergency_months"]) if updated else 15.1
        }
    }

@router.get("/export")
def export_audit_report(user: Dict[str, Any] = Depends(get_current_user)):
    conn = get_db()
    cursor = conn.cursor()

    cursor.execute("SELECT * FROM accounts WHERE user_id = ?;", (user["id"],))
    accounts = cursor.fetchall()

    cursor.execute("SELECT * FROM transactions WHERE user_id = ? ORDER BY created_at DESC LIMIT 20;", (user["id"],))
    txs = cursor.fetchall()

    cursor.execute("SELECT * FROM goals WHERE user_id = ?;", (user["id"],))
    goals = cursor.fetchall()

    conn.close()

    lines = [
        "===========================================================",
        "                 FINSIGHT FINANCIAL AUDIT REPORT           ",
        "===========================================================",
        f"Generated At: {__import__('time').strftime('%Y-%m-%d %H:%M:%S')}",
        "Storage Engine: Persistent SQLite3 (finsight.db)",
        "Backend Server: Python FastAPI",
        "",
        "--- CONNECTED ACCOUNTS ---"
    ]

    for a in accounts:
        lines.append(f"• [{a['institution']}] {a['sub_type']} | Balance: ₹{float(a['balance']):,.2f} ({a['type'].upper()})")

    lines.append("")
    lines.append("--- ACTIVE FINANCIAL GOALS ---")
    for g in goals:
        pct = (float(g['current_amount']) / float(g['target_amount']) * 100) if float(g['target_amount']) > 0 else 0
        lines.append(f"• {g['name']}: ₹{float(g['current_amount']):,.0f} / ₹{float(g['target_amount']):,.0f} ({pct:.1f}%) Target: {g['target_date']}")

    lines.append("")
    lines.append("--- RECENT TRANSACTIONS LEDGER ---")
    for t in txs:
        sign = "+" if t['type'] == 'income' else "-"
        lines.append(f"• {t['date']} | {t['merchant']} ({t['category']}): {sign}₹{float(t['amount']):,.2f} via {t['method']}")

    lines.append("")
    lines.append("==================== END OF AUDIT ==========================")

    return PlainTextResponse("\n".join(lines), media_type="text/plain")

