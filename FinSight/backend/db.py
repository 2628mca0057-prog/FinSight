"""
FinSight Database Engine (SQLite)
Provides persistent relational storage for all 9 hubs of FinSight.
"""

import os
import sys
import json
import sqlite3
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

DB_PATH = ROOT_DIR / "finsight.db"
DEMO_USER_ID = "user-nikhil-demo"

def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn

def ensure_column(cursor, table: str, column: str, col_type: str):
    cursor.execute(f"PRAGMA table_info({table});")
    cols = [r["name"] for r in cursor.fetchall()]
    if column not in cols:
        cursor.execute(f"ALTER TABLE {table} ADD COLUMN {column} {col_type};")

def init_db():
    conn = get_db()
    cursor = conn.cursor()

    # 0. Users & Sessions
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        avatar_initials TEXT DEFAULT 'US',
        created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    """)

    cursor.execute("""
    CREATE TABLE IF NOT EXISTS sessions (
        token TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    """)

    # 1. Accounts Table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS accounts (
        id TEXT PRIMARY KEY,
        institution TEXT NOT NULL,
        logo_text TEXT,
        type TEXT NOT NULL, -- 'bank', 'demat', 'credit'
        sub_type TEXT,
        account_number TEXT,
        full_number TEXT,
        is_masked INTEGER DEFAULT 1,
        balance REAL NOT NULL DEFAULT 0.0,
        credit_limit REAL DEFAULT 0.0,
        status_text TEXT,
        status_class TEXT,
        card_class TEXT,
        footer_left TEXT,
        footer_right TEXT,
        raw_code TEXT,
        is_custom INTEGER DEFAULT 0,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    """)

    # 2. Transactions Table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS transactions (
        id TEXT PRIMARY KEY,
        merchant TEXT NOT NULL,
        desc TEXT,
        category TEXT NOT NULL,
        method TEXT,
        account TEXT,
        account_id TEXT,
        amount REAL NOT NULL,
        type TEXT NOT NULL, -- 'expense', 'income'
        date TEXT,
        month TEXT,
        status TEXT DEFAULT 'Completed',
        icon TEXT,
        icon_class TEXT,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    """)

    # 3. Goals Table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS goals (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        category TEXT NOT NULL,
        icon TEXT,
        color TEXT,
        target_amount REAL NOT NULL,
        current_amount REAL NOT NULL DEFAULT 0.0,
        target_date TEXT,
        created_date TEXT,
        description TEXT,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    """)

    # 4. Goal Contributions Table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS goal_contributions (
        id TEXT PRIMARY KEY,
        goal_id TEXT NOT NULL,
        goal_name TEXT NOT NULL,
        amount REAL NOT NULL,
        date TEXT,
        account TEXT,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    """)

    # 5. Transfers Table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS transfers (
        id TEXT PRIMARY KEY,
        from_name TEXT NOT NULL,
        to_name TEXT NOT NULL,
        amount REAL NOT NULL,
        date TEXT,
        status TEXT DEFAULT 'Completed',
        created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    """)

    # 6. Classification Rules Table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS rules (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        category TEXT NOT NULL,
        icon TEXT,
        keywords TEXT NOT NULL, -- JSON array
        confidence TEXT DEFAULT '99.0%',
        active INTEGER DEFAULT 1,
        matches INTEGER DEFAULT 0,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    """)

    # 7. Connected Gateways Table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS gateways (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        handle TEXT,
        icon TEXT,
        desc TEXT,
        status TEXT DEFAULT 'Connected',
        tx_count TEXT,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    """)

    # 8. Sync Stream Table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS sync_stream (
        id TEXT PRIMARY KEY,
        time TEXT,
        gateway TEXT,
        title TEXT,
        status TEXT,
        amount TEXT,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    """)

    # 9. AI Insights Table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS insights (
        id TEXT PRIMARY KEY,
        title TEXT,
        content TEXT NOT NULL,
        action_text TEXT,
        action_toast TEXT,
        dismissed INTEGER DEFAULT 0,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    """)

    # 10. Analytics Targets
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS analytics_targets (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        projected_corpus REAL DEFAULT 985000.0,
        target_date TEXT DEFAULT 'Dec 2026',
        emergency_months REAL DEFAULT 15.1,
        updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    """)

    # 11. Scanner State
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS scanner_state (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        bills_parsed INTEGER DEFAULT 24,
        total_extracted REAL DEFAULT 42890.0,
        auto_match_rate TEXT DEFAULT '98.5%',
        updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    """)

    # 12. Category Monthly Budgets
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS budgets (
        id TEXT PRIMARY KEY,
        category TEXT NOT NULL,
        label TEXT NOT NULL,
        icon TEXT DEFAULT '💳',
        monthly_limit REAL NOT NULL DEFAULT 5000.0,
        alert_threshold INTEGER DEFAULT 85,
        user_id TEXT,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    """)

    # Ensure user_id column exists across all relational tables
    for tbl in [
        "accounts", "transactions", "goals", "goal_contributions",
        "transfers", "rules", "gateways", "sync_stream",
        "insights", "analytics_targets", "scanner_state", "budgets"
    ]:
        ensure_column(cursor, tbl, "user_id", "TEXT")

    conn.commit()
    seed_defaults_if_empty(conn)
    conn.close()

def seed_defaults_if_empty(conn):
    cursor = conn.cursor()

    # Seed Default Demo User (password login required via /api/auth/login)
    cursor.execute("SELECT id FROM users WHERE id = ?;", (DEMO_USER_ID,))
    if not cursor.fetchone():
        from backend.auth import hash_password
        cursor.execute("""
        INSERT INTO users (id, name, email, password_hash, avatar_initials)
        VALUES (?, ?, ?, ?, ?);
        """, (DEMO_USER_ID, "Nikhil Tyagi", "nikhil@finsight.com", hash_password("password123"), "NT"))

    # Revoke any legacy static predictable demo token if present
    cursor.execute("DELETE FROM sessions WHERE token = ?;", ("demo-token-nikhil-2026",))

    # Assign user_id to any unassigned rows
    for tbl in [
        "accounts", "transactions", "goals", "goal_contributions",
        "transfers", "rules", "gateways", "sync_stream",
        "insights", "analytics_targets", "scanner_state", "budgets"
    ]:
        cursor.execute(f"UPDATE {tbl} SET user_id = ? WHERE user_id IS NULL;", (DEMO_USER_ID,))

    # Seed Accounts
    cursor.execute("SELECT COUNT(*) FROM accounts;")
    if cursor.fetchone()[0] == 0:
        default_accounts = [
            ("hdfc-salary", "HDFC Bank", "HDFC BANK", "bank", "Corporate Salary Account", "•••• •••• •••• 8831", "5010 0482 9188 31", 1, 284500, 0, "● Live Sync", "live", "card-hdfc", "Primary Operating A/c", "Salary Credit Active", "HDFC", 0),
            ("icici-privilege", "ICICI Bank", "ICICI BANK", "bank", "iMobile Privilege Savings", "•••• •••• •••• 4190", "1029 4820 9419 02", 1, 145000, 0, "● Auto-Sweep Active", "live", "card-icici", "Emergency Liquidity Pool", "High Yield Linked", "ICICI", 0),
            ("hdfc-regalia", "HDFC Credit Cards", "REGALIA GOLD", "credit", "Visa Infinite Revolving Credit", "•••• •••• •••• 9924", "4528 9201 8492 9924", 1, 18500, 400000, "Due in 12 Days", "warning", "card-regalia", "Available: ₹3,81,500", "Billed: ₹18,500.00", "CREDIT", 0),
            ("zerodha-demat", "Zerodha Broking", "ZERODHA KITE", "demat", "Equity & Direct Mutual Funds", "1208 1600 3920 1849", "1208 1600 3920 1849", 0, 412800, 0, "● Real-time NAV", "live", "card-zerodha", "Portfolio CAGR: +18.4%", "Demat A/c Active", "DEMAT", 0),
            ("cash-wallet", "Physical Cash Wallet", "CASH WALLET", "bank", "Physical Cash & Currency Notes", "Cash In Hand", "Cash In Hand", 0, 14500, 0, "● Active Cash", "live", "card-cash", "Wallet & Petty Cash", "Immediate Liquidity", "CASH", 0)
        ]
        cursor.executemany("""
        INSERT INTO accounts (id, institution, logo_text, type, sub_type, account_number, full_number, is_masked, balance, credit_limit, status_text, status_class, card_class, footer_left, footer_right, raw_code, is_custom)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
        """, default_accounts)

    # Seed Transactions
    cursor.execute("SELECT COUNT(*) FROM transactions;")
    if cursor.fetchone()[0] == 0:
        default_transactions = [
            ("TX-101", "Amazon India", "Electronics & Gadgets", "Shopping", "HDFC Millennia Card", "HDFC", "hdfc-salary", 1240, "expense", "Today, 2:45 PM", "Sep", "Completed", "🛒", "shopping-icon"),
            ("TX-102", "Netflix Premium 4K", "Monthly Subscription", "Entertainment", "Auto-Debit e-Mandate", "HDFC", "hdfc-salary", 649, "expense", "Today, 8:15 AM", "Sep", "Completed", "🎬", "media-icon"),
            ("TX-103", "TechCorp Salary Credit", "Monthly Salary Credit", "Income", "NEFT Inward Direct", "HDFC", "hdfc-salary", 65000, "income", "1 Sep, 10:00 AM", "Sep", "Completed", "💼", "salary-icon"),
            ("TX-104", "Zomato Gourmet", "Dinner Delivery", "Food", "UPI Instant (GPay)", "ICICI", "icici-privilege", 560, "expense", "Yesterday, 9:20 PM", "Sep", "Completed", "🍔", "food-icon"),
            ("TX-105", "Uber Premier Ride", "Airport Commute", "Commute", "Paytm UPI Push", "ICICI", "icici-privilege", 340, "expense", "14 Sep, 6:30 PM", "Sep", "Completed", "🚗", "travel-icon"),
            ("TX-106", "Freelance UI Design Milestone", "SaaS Client Wireframes", "Income", "Direct Bank Wire", "ICICI", "icici-privilege", 18500, "income", "12 Sep, 3:15 PM", "Sep", "Completed", "💻", "freelance-icon"),
            ("TX-107", "Adani Electricity Mumbai", "Residential Power Utility", "Utilities", "BillDesk Auto-Debit", "HDFC", "hdfc-salary", 1890, "expense", "28 Aug, 4:10 PM", "Aug", "Completed", "⚡", "util-icon"),
            ("TX-108", "Swiggy Instamart", "Grocery Essentials", "Food", "ICICI iMobile UPI", "ICICI", "icici-privilege", 420, "expense", "27 Aug, 11:45 AM", "Aug", "Completed", "🍎", "grocery-icon"),
            ("TX-109", "Zerodha Coin Nifty 50 SIP", "Automated Index Allocation", "Investments", "NACH Mandate", "Zerodha", "zerodha-demat", 10000, "expense", "25 Aug, 9:00 AM", "Aug", "Completed", "📈", "invest-icon"),
            ("TX-110", "Starbucks Reserve", "Beverages & Pastries", "Food", "ICICI Coral Card", "ICICI", "icici-privilege", 380, "expense", "24 Aug, 5:15 PM", "Aug", "Completed", "☕", "coffee-icon")
        ]
        cursor.executemany("""
        INSERT INTO transactions (id, merchant, desc, category, method, account, account_id, amount, type, date, month, status, icon, icon_class)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
        """, default_transactions)

    # Seed Goals
    cursor.execute("SELECT COUNT(*) FROM goals;")
    if cursor.fetchone()[0] == 0:
        default_goals = [
            ("goal-emergency", "Emergency Fund (6 Months)", "Safety", "🛡️", "purple", 300000, 240000, "2026-12-31", "2026-01-15", "6 months of living expenses safely buffered in liquid FD"),
            ("goal-car", "New Electric Car (Tata Curvv.ev)", "Vehicle", "🚗", "teal", 800000, 480000, "2027-06-30", "2026-02-10", "Down payment and initial insurance corpus for EV purchase"),
            ("goal-vacation", "Bali & Komodo Island Vacation", "Travel", "🏝️", "pink", 150000, 115000, "2026-11-20", "2026-03-01", "7-day luxury diving trip with all flights and stay covered"),
            ("goal-macbook", "Apple MacBook Pro M4 Max", "Work & Tech", "💻", "orange", 250000, 185000, "2026-10-31", "2026-04-12", "Hardware upgrade for development & machine learning")
        ]
        cursor.executemany("""
        INSERT INTO goals (id, name, category, icon, color, target_amount, current_amount, target_date, created_date, description)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
        """, default_goals)

    # Seed Goal Contributions
    cursor.execute("SELECT COUNT(*) FROM goal_contributions;")
    if cursor.fetchone()[0] == 0:
        default_contributions = [
            ("gc-1", "goal-emergency", "Emergency Fund (6 Months)", 15000, "Yesterday, 10:30 AM", "HDFC Salary A/c"),
            ("gc-2", "goal-car", "New Electric Car (Tata Curvv.ev)", 20000, "28 Oct 2026", "ICICI Savings A/c"),
            ("gc-3", "goal-vacation", "Bali & Komodo Island Vacation", 8000, "15 Oct 2026", "HDFC Salary A/c")
        ]
        cursor.executemany("""
        INSERT INTO goal_contributions (id, goal_id, goal_name, amount, date, account)
        VALUES (?, ?, ?, ?, ?, ?);
        """, default_contributions)

    # Seed Transfers
    cursor.execute("SELECT COUNT(*) FROM transfers;")
    if cursor.fetchone()[0] == 0:
        default_transfers = [
            ("TXN-9082", "HDFC Salary A/c", "Zerodha Trading Wallet", 10000, "Yesterday, 09:30 AM", "Completed"),
            ("TXN-8741", "ICICI Savings A/c", "HDFC Regalia Credit Card", 22500, "28 Sep, 02:15 PM", "Completed")
        ]
        cursor.executemany("""
        INSERT INTO transfers (id, from_name, to_name, amount, date, status)
        VALUES (?, ?, ?, ?, ?, ?);
        """, default_transfers)

    # Seed Rules
    cursor.execute("SELECT COUNT(*) FROM rules;")
    if cursor.fetchone()[0] == 0:
        default_rules = [
            ("rule-food", "Food & Dining Matcher", "Food", "🍔", json.dumps(["zomato", "swiggy", "starbucks", "mcdonald's", "dominos", "burger", "kfc", "cafe", "restaurant", "subway", "dine"]), "99.8%", 1, 42),
            ("rule-commute", "Commute & Fuel Matcher", "Commute", "🚗", json.dumps(["uber", "ola", "rapido", "indian oil", "fastag", "metro", "bharat petroleum", "hpcl", "fuel", "toll"]), "98.6%", 1, 28),
            ("rule-shopping", "Retail & Shopping Matcher", "Shopping", "🛒", json.dumps(["amazon", "flipkart", "myntra", "zara", "nykaa", "decathlon", "ajio", "tata cliq", "retail"]), "97.4%", 1, 31),
            ("rule-utilities", "Utilities & Telecom Matcher", "Utilities", "⚡", json.dumps(["adani electricity", "tata power", "airtel", "jio", "billdesk", "broadband", "bescom", "water bill", "electricity"]), "99.9%", 1, 19)
        ]
        cursor.executemany("""
        INSERT INTO rules (id, name, category, icon, keywords, confidence, active, matches)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?);
        """, default_rules)

    # Seed Gateways
    cursor.execute("SELECT COUNT(*) FROM gateways;")
    if cursor.fetchone()[0] == 0:
        default_gateways = [
            ("gw-gpay", "Google Pay (GPay)", "nikhil@okaxis", "🔵", "Captures instant push notifications and UPI QR transfers initiated via Google Pay.", "Connected", "28"),
            ("gw-phonepe", "PhonePe", "nikhil@ybl", "🟣", "Auto-syncs utility bills, mobile recharges, and merchant scan-and-pay transactions.", "Connected", "18"),
            ("gw-cred", "CRED Pay & Cards", "HDFC Regalia & ICICI Cards", "⚫", "Real-time credit card statement reconciliation, unbilled transactions, and bill due reminders.", "Connected", "14"),
            ("gw-paytm", "Paytm UPI & FASTag", "Wallet & Vehicle FASTag", "🔷", "Captures highway toll deductions and quick micro-wallet payments automatically.", "Connected", "6"),
            ("gw-sms", "On-Device Bank SMS Engine", "Local Sandboxed Processing", "📱", "Reads incoming bank debit/credit SMS locally on your device with 0 cloud transmission. Privacy-first architecture.", "Active", "100% Private")
        ]
        cursor.executemany("""
        INSERT INTO gateways (id, name, handle, icon, desc, status, tx_count)
        VALUES (?, ?, ?, ?, ?, ?, ?);
        """, default_gateways)

    # Seed Sync Stream
    cursor.execute("SELECT COUNT(*) FROM sync_stream;")
    if cursor.fetchone()[0] == 0:
        default_stream = [
            ("str-1", "Just now", "Google Pay", "Amazon India • HDFC Card", "Instant Webhook", "-₹1,240"),
            ("str-2", "Today, 8:15 AM", "CRED", "Netflix 4K • e-Mandate", "Auto-Matched", "-₹649"),
            ("str-3", "Yesterday, 9:20 PM", "PhonePe", "Zomato Gourmet • UPI Push", "Instant Webhook", "-₹560"),
            ("str-4", "14 Sep, 6:30 PM", "Paytm", "Uber Premier • Wallet Debit", "Instant Webhook", "-₹340")
        ]
        cursor.executemany("""
        INSERT INTO sync_stream (id, time, gateway, title, status, amount)
        VALUES (?, ?, ?, ?, ?, ?);
        """, default_stream)

    # Seed Insights
    cursor.execute("SELECT COUNT(*) FROM insights;")
    if cursor.fetchone()[0] == 0:
        default_insights = [
            ("ins-1", "Food Delivery Optimization", "<p>Food spending is up <strong>22%</strong> this month, mostly from delivery orders on weekdays.</p><p>Cutting <strong>2 orders a week</strong> could save about <strong>₹1,800/month</strong> towards your Net Worth target.</p>", "🎯 Set Food Budget Rule", "Food budget limit rule configured! Alert threshold set at ₹8,000.", 0),
            ("ins-2", "Idle Cash Yield Maximization", "<p>You maintain <strong>₹1,45,000</strong> in secondary ICICI savings earning 2.70% p.a.</p><p>Activating <strong>Auto-Sweep FD linkage</strong> earns <strong>6.80% p.a. (+₹7,800/yr)</strong> with zero lock-in penalty.</p>", "⚡ Enable Auto-Sweep Linkage", "Auto-Sweep linked to ICICI Savings! Estimated annual interest: +₹7,800.", 0),
            ("ins-3", "Section 80C Tax Headroom", "<p>You have <strong>₹45,000 remaining headroom</strong> under Section 80C before 31 March.</p><p>Allocating into <strong>ELSS Mutual Funds</strong> saves 30% direct tax while compounding capital.</p>", "📈 Explore ELSS Tax-Savers", "Section 80C ELSS portfolio recommendations opened.", 0)
        ]
        cursor.executemany("""
        INSERT INTO insights (id, title, content, action_text, action_toast, dismissed)
        VALUES (?, ?, ?, ?, ?, ?);
        """, default_insights)

    # Seed Analytics Targets
    cursor.execute("SELECT COUNT(*) FROM analytics_targets;")
    if cursor.fetchone()[0] == 0:
        cursor.execute("""
        INSERT INTO analytics_targets (id, projected_corpus, target_date, emergency_months)
        VALUES (1, 985000.0, 'Dec 2026', 15.1);
        """)

    # Seed Scanner State
    cursor.execute("SELECT COUNT(*) FROM scanner_state;")
    if cursor.fetchone()[0] == 0:
        cursor.execute("""
        INSERT INTO scanner_state (id, bills_parsed, total_extracted, auto_match_rate)
        VALUES (1, 24, 42890.0, '98.5%');
        """)

    # Seed default monthly category budgets for any user without budgets
    cursor.execute("SELECT id FROM users;")
    user_rows = cursor.fetchall()
    for urow in user_rows:
        uid = urow["id"] if isinstance(urow, sqlite3.Row) else urow[0]
        cursor.execute("SELECT COUNT(*) FROM budgets WHERE user_id = ?;", (uid,))
        if cursor.fetchone()[0] == 0:
            seed_default_budgets_for_user(cursor, uid)

    conn.commit()

# --- Row to Dict Converters (CamelCase for Frontend Compatibility) ---
def row_to_account(row):
    if not row:
        return None
    d = dict(row)
    return {
        "id": d.get("id"),
        "institution": d.get("institution"),
        "logoText": d.get("logo_text"),
        "type": d.get("type"),
        "subType": d.get("sub_type"),
        "accountNumber": d.get("account_number"),
        "fullNumber": d.get("full_number"),
        "isMasked": bool(d.get("is_masked", 1)),
        "balance": float(d.get("balance", 0.0)),
        "creditLimit": float(d.get("credit_limit", 0.0)),
        "statusText": d.get("status_text"),
        "statusClass": d.get("status_class"),
        "cardClass": d.get("card_class"),
        "footerLeft": d.get("footer_left"),
        "footerRight": d.get("footer_right"),
        "rawCode": d.get("raw_code"),
        "isCustom": bool(d.get("is_custom", 0))
    }

def row_to_transaction(row):
    if not row:
        return None
    d = dict(row)
    return {
        "id": d.get("id"),
        "merchant": d.get("merchant"),
        "desc": d.get("desc"),
        "category": d.get("category"),
        "method": d.get("method"),
        "account": d.get("account"),
        "accountId": d.get("account_id"),
        "amount": float(d.get("amount", 0.0)),
        "type": d.get("type"),
        "date": d.get("date"),
        "month": d.get("month"),
        "status": d.get("status"),
        "icon": d.get("icon"),
        "iconClass": d.get("icon_class")
    }

def row_to_goal(row):
    if not row:
        return None
    d = dict(row)
    return {
        "id": d.get("id"),
        "name": d.get("name"),
        "category": d.get("category"),
        "icon": d.get("icon"),
        "color": d.get("color"),
        "targetAmount": float(d.get("target_amount", 0.0)),
        "currentAmount": float(d.get("current_amount", 0.0)),
        "targetDate": d.get("target_date"),
        "createdDate": d.get("created_date"),
        "description": d.get("description")
    }

def row_to_transfer(row):
    if not row:
        return None
    d = dict(row)
    return {
        "id": d.get("id"),
        "fromName": d.get("from_name"),
        "toName": d.get("to_name"),
        "amount": float(d.get("amount", 0.0)),
        "date": d.get("date"),
        "status": d.get("status")
    }

def row_to_rule(row):
    if not row:
        return None
    d = dict(row)
    keywords = []
    if d.get("keywords"):
        try:
            keywords = json.loads(d["keywords"])
        except Exception:
            keywords = [k.strip() for k in str(d["keywords"]).split(",")]
    return {
        "id": d.get("id"),
        "name": d.get("name"),
        "category": d.get("category"),
        "icon": d.get("icon"),
        "keywords": keywords,
        "confidence": d.get("confidence"),
        "active": bool(d.get("active", 1)),
        "matches": int(d.get("matches", 0))
    }

def row_to_gateway(row):
    if not row:
        return None
    d = dict(row)
    return {
        "id": d.get("id"),
        "name": d.get("name"),
        "handle": d.get("handle"),
        "icon": d.get("icon"),
        "desc": d.get("desc"),
        "status": d.get("status"),
        "txCount": d.get("tx_count")
    }

def row_to_sync_stream(row):
    if not row:
        return None
    d = dict(row)
    return {
        "id": d.get("id"),
        "time": d.get("time"),
        "gateway": d.get("gateway"),
        "title": d.get("title"),
        "status": d.get("status"),
        "amount": d.get("amount")
    }

def row_to_insight(row):
    if not row:
        return None
    d = dict(row)
    return {
        "id": d.get("id"),
        "title": d.get("title"),
        "content": d.get("content"),
        "actionText": d.get("action_text"),
        "actionToast": d.get("action_toast"),
        "dismissed": bool(d.get("dismissed", 0))
    }

def row_to_user(row):
    if not row:
        return None
    d = dict(row)
    return {
        "id": d.get("id"),
        "name": d.get("name"),
        "email": d.get("email"),
        "avatarInitials": d.get("avatar_initials", "US")
    }

DEFAULT_BUDGET_CATEGORIES = [
    ("Food", "Food & Dining", "🍔", 8000.0, 85),
    ("Shopping", "Shopping & Retail", "🛒", 10000.0, 85),
    ("Utilities", "Utilities & Bills", "⚡", 5000.0, 85),
    ("Commute", "Commute & Travel", "🚗", 4000.0, 85),
    ("Entertainment", "Entertainment & Subscriptions", "🎬", 2500.0, 85),
    ("Investments", "Investments & SIPs", "📈", 15000.0, 90),
    ("Health", "Health & Medical", "🏥", 3000.0, 85),
    ("General", "General Expenses", "💳", 5000.0, 85),
]

def seed_default_budgets_for_user(cursor, user_id: str):
    rows = []
    for cat, label, icon, limit, threshold in DEFAULT_BUDGET_CATEGORIES:
        slug = cat.lower().replace(" ", "-")
        rows.append((f"bdg-{user_id}-{slug}", cat, label, icon, limit, threshold, user_id))
    cursor.executemany("""
    INSERT OR IGNORE INTO budgets (id, category, label, icon, monthly_limit, alert_threshold, user_id)
    VALUES (?, ?, ?, ?, ?, ?, ?);
    """, rows)

def row_to_budget(row):
    if not row:
        return None
    d = dict(row)
    return {
        "id": d.get("id"),
        "category": d.get("category"),
        "label": d.get("label"),
        "icon": d.get("icon") or "💳",
        "monthlyLimit": float(d.get("monthly_limit", 5000.0)),
        "alertThreshold": int(d.get("alert_threshold", 85))
    }

def seed_new_user_data(conn, user_id: str, user_name: str):
    cursor = conn.cursor()
    first_name = user_name.split()[0] if user_name else "My"

    # 1. Accounts
    default_accounts = [
        (f"acc-{user_id}-1", f"{first_name}'s Salary A/c", "HDFC BANK", "bank", "Primary Operating Account", "•••• •••• •••• 1290", "5010 0981 1290 41", 1, 54000.0, 0.0, "● Live Sync", "live", "card-hdfc", "Primary Inflow Account", "Salary Active", "HDFC", 0, user_id),
        (f"acc-{user_id}-2", "Physical Cash Wallet", "CASH WALLET", "bank", "Cash In Hand & Notes", "Cash In Hand", "Cash In Hand", 0, 4500.0, 0.0, "● Active Cash", "live", "card-cash", "Wallet & Petty Cash", "Immediate Liquidity", "CASH", 0, user_id)
    ]
    cursor.executemany("""
    INSERT INTO accounts (id, institution, logo_text, type, sub_type, account_number, full_number, is_masked, balance, credit_limit, status_text, status_class, card_class, footer_left, footer_right, raw_code, is_custom, user_id)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
    """, default_accounts)

    # 2. Goals
    default_goals = [
        (f"goal-{user_id}-1", "Emergency Reserve Fund", "Safety", "🛡️", "purple", 150000.0, 25000.0, "2027-06-30", "2026-11-30", "Liquid emergency cushion for living expenses", user_id),
        (f"goal-{user_id}-2", "Annual Vacation Trip", "Travel", "🏝️", "teal", 80000.0, 20000.0, "2027-12-15", "2026-11-30", "Holiday travel savings corpus", user_id)
    ]
    cursor.executemany("""
    INSERT INTO goals (id, name, category, icon, color, target_amount, current_amount, target_date, created_date, description, user_id)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
    """, default_goals)

    # 3. Transactions across rolling 6 calendar months so every month has starter activity
    from datetime import datetime
    now = datetime.now()
    default_transactions = []
    sample_expenses = [
        ("Supermarket Groceries", "Weekly Food Supplies", "Food", "UPI Instant", 1850.0, "🛒", "shopping-icon"),
        ("City Power Utility", "Monthly Electricity Bill", "Utilities", "Auto-Debit", 1420.0, "⚡", "util-icon"),
        ("Metro & Cab Commute", "Daily Travel Pass", "Commute", "UPI Push", 980.0, "🚗", "travel-icon"),
        ("Online Retail Store", "Apparel & Electronics", "Shopping", "Debit Card", 2450.0, "🛍️", "shopping-icon"),
        ("Dining & Coffee", "Restaurants & Cafe", "Food", "Cash Payment", 1120.0, "☕", "food-icon"),
        ("Streaming & Broadband", "Monthly Subscriptions", "Entertainment", "Auto-Debit", 899.0, "🎬", "media-icon")
    ]
    tx_idx = 1
    for offset in range(5, -1, -1):
        m_num = now.month - offset
        y_num = now.year
        while m_num <= 0:
            m_num += 12
            y_num -= 1
        mk = datetime(y_num, m_num, 1).strftime("%b")
        salary_amt = 58000.0 + ((5 - offset) * 1000.0)
        default_transactions.append((
            f"TX-{user_id}-{tx_idx}", "Monthly Salary Credit", f"Salary • {mk} {y_num}", "Income", "NEFT Inward",
            f"{first_name}'s Salary A/c", f"acc-{user_id}-1", salary_amt, "income",
            f"1 {mk} {y_num}, 10:00 AM", mk, "Completed", "💼", "salary-icon", user_id
        ))
        tx_idx += 1
        exp = sample_expenses[offset % len(sample_expenses)]
        acc_label = "Physical Cash Wallet" if exp[3] == "Cash Payment" else f"{first_name}'s Salary A/c"
        acc_ref = f"acc-{user_id}-2" if exp[3] == "Cash Payment" else f"acc-{user_id}-1"
        date_str = f"Today, {now.day} {mk} {y_num}" if offset == 0 else f"12 {mk} {y_num}, 6:30 PM"
        default_transactions.append((
            f"TX-{user_id}-{tx_idx}", exp[0], exp[1], exp[2], exp[3],
            acc_label, acc_ref, exp[4], "expense",
            date_str, mk, "Completed", exp[5], exp[6], user_id
        ))
        tx_idx += 1

    cursor.executemany("""
    INSERT INTO transactions (id, merchant, desc, category, method, account, account_id, amount, type, date, month, status, icon, icon_class, user_id)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
    """, default_transactions)

    # 4. Rules
    default_rules = [
        (f"rule-{user_id}-1", "Food & Dining Matcher", "Food", "🍔", json.dumps(["zomato", "swiggy", "starbucks", "cafe", "restaurant", "food"]), "99.0%", 1, 1, user_id),
        (f"rule-{user_id}-2", "Commute & Fuel Matcher", "Commute", "🚗", json.dumps(["uber", "ola", "metro", "fuel", "petrol"]), "98.5%", 1, 0, user_id),
        (f"rule-{user_id}-3", "Shopping Matcher", "Shopping", "🛒", json.dumps(["amazon", "flipkart", "myntra", "retail"]), "97.0%", 1, 1, user_id)
    ]
    cursor.executemany("""
    INSERT INTO rules (id, name, category, icon, keywords, confidence, active, matches, user_id)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);
    """, default_rules)

    # 5. Gateways
    default_gateways = [
        (f"gw-{user_id}-gpay", "Google Pay (UPI)", f"{first_name.lower()}@okhdfc", "🔵", "Direct UPI transfers & merchant QR scanning", "Connected", "1", user_id),
        (f"gw-{user_id}-sms", "On-Device SMS Engine", "Local Sandboxed Processing", "📱", "Privacy-first bank SMS parsing with zero cloud transmission", "Active", "100% Private", user_id)
    ]
    cursor.executemany("""
    INSERT INTO gateways (id, name, handle, icon, desc, status, tx_count, user_id)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?);
    """, default_gateways)

    # 6. Analytics Targets
    cursor.execute("""
    INSERT INTO analytics_targets (projected_corpus, target_date, emergency_months, user_id)
    VALUES (500000.0, 'Dec 2027', 12.0, ?);
    """, (user_id,))

    # 7. Scanner State
    cursor.execute("""
    INSERT INTO scanner_state (bills_parsed, total_extracted, auto_match_rate, user_id)
    VALUES (0, 0.0, '100%', ?);
    """, (user_id,))

    # 8. Monthly Category Budgets
    seed_default_budgets_for_user(cursor, user_id)

    conn.commit()

if __name__ == "__main__":
    init_db()
    print("Database initialized successfully at", DB_PATH)
