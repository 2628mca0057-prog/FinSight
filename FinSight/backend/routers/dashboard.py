"""
FinSight Dashboard Aggregator Router
Provides single-turn dashboard KPI metrics, multi-month comparisons,
recent transactions, and goals status.
"""

from fastapi import APIRouter, Query, Depends
from typing import Optional, Dict, Any
from datetime import datetime
from backend.db import get_db, row_to_transaction, row_to_goal, row_to_account
from backend.auth import get_current_user

router = APIRouter(prefix="/api/dashboard", tags=["Dashboard"])

def get_rolling_month_keys(count: int = 6):
    now = datetime.now()
    keys = []
    for offset in range(count - 1, -1, -1):
        m = now.month - offset
        y = now.year
        while m <= 0:
            m += 12
            y -= 1
        keys.append(datetime(y, m, 1).strftime("%b"))
    return keys

@router.get("/summary")
def get_dashboard_summary(
    month: Optional[str] = Query(None, description="Selected month (defaults to current calendar month)"),
    user: Dict[str, Any] = Depends(get_current_user)
):
    conn = get_db()
    cursor = conn.cursor()

    # 1. Accounts & Net Worth
    cursor.execute("SELECT * FROM accounts WHERE user_id = ?;", (user["id"],))
    account_rows = cursor.fetchall()
    liquid_cash = 0.0
    investments = 0.0
    credit_dues = 0.0

    for a in account_rows:
        b = float(a["balance"] or 0.0)
        t = (a["type"] or "").lower()
        if t == "demat":
            investments += b
        elif t == "credit":
            credit_dues += b
        else:
            liquid_cash += b

    net_worth = liquid_cash + investments - credit_dues

    # 2. Month-specific Transactions & Cashflow
    m_param = month or datetime.now().strftime("%b")
    cursor.execute("""
    SELECT COALESCE(SUM(amount), 0) FROM transactions
    WHERE user_id = ? AND (month = ? OR date LIKE ?) AND type = 'income';
    """, (user["id"], m_param, f"%{m_param}%"))
    month_income = float(cursor.fetchone()[0] or 0.0)

    cursor.execute("""
    SELECT COALESCE(SUM(amount), 0) FROM transactions
    WHERE user_id = ? AND (month = ? OR date LIKE ?) AND type = 'expense';
    """, (user["id"], m_param, f"%{m_param}%"))
    month_expense = float(cursor.fetchone()[0] or 0.0)

    net_savings = month_income - month_expense
    savings_rate = (net_savings / month_income * 100) if month_income > 0 else 0.0

    # 3. Recent Transactions (latest 5)
    cursor.execute("SELECT * FROM transactions WHERE user_id = ? ORDER BY created_at DESC LIMIT 5;", (user["id"],))
    recent_txs = [row_to_transaction(r) for r in cursor.fetchall()]

    # 4. Goals
    cursor.execute("SELECT * FROM goals WHERE user_id = ? ORDER BY created_at ASC LIMIT 4;", (user["id"],))
    goals = [row_to_goal(r) for r in cursor.fetchall()]

    # 5. Active Insights Count
    cursor.execute("SELECT COUNT(*) FROM insights WHERE user_id = ? AND dismissed = 0;", (user["id"],))
    insights_count = cursor.fetchone()[0]

    # 6. Rolling Monthly Overview for Chart synced with current calendar
    hist_baselines = {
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
    is_demo = user["id"] == "user-nikhil-demo"
    months_data = {}
    for mk in get_rolling_month_keys(6):
        cursor.execute("""
        SELECT
            COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0) as inc,
            COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) as exp
        FROM transactions
        WHERE user_id = ? AND (month = ? OR date LIKE ?);
        """, (user["id"], mk, f"%{mk}%"))
        agg = cursor.fetchone()
        db_inc = float(agg["inc"] or 0.0)
        db_exp = float(agg["exp"] or 0.0)
        if is_demo and mk in hist_baselines:
            months_data[mk] = {
                "income": db_inc if db_inc > 0 else hist_baselines[mk]["income"],
                "expense": db_exp if db_exp > 0 else hist_baselines[mk]["expense"]
            }
        else:
            months_data[mk] = {"income": db_inc, "expense": db_exp}

    conn.close()

    return {
        "user": user,
        "selectedMonth": m_param,
        "netWorth": net_worth,
        "liquidCash": liquid_cash,
        "investments": investments,
        "creditDues": credit_dues,
        "monthIncome": month_income,
        "monthExpense": month_expense,
        "netSavings": net_savings,
        "savingsRate": round(savings_rate, 1),
        "recentTransactions": recent_txs,
        "goals": goals,
        "accounts": [row_to_account(a) for a in account_rows],
        "activeInsightsCount": insights_count,
        "chartOverview": months_data
    }

