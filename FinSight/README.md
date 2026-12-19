# FinSight — The Smart Wealth Manager

<div align="center">

![FinSight Logo](frontend/logo.svg)

### Intelligent Personal Wealth, Cashflow Analytics & Full-Stack Portfolio Management

[![Frontend: HTML5 / CSS3 / Vanilla JS](https://img.shields.io/badge/Frontend-HTML5%20%2F%20CSS3%20%2F%20Vanilla%20JS-3b82f6?style=for-the-badge&logo=html5)](frontend/style.css)
[![Backend: FastAPI + Python](https://img.shields.io/badge/Backend-FastAPI%20%2B%20Uvicorn-059669?style=for-the-badge&logo=fastapi)](backend/main.py)
[![Database: SQLite3](https://img.shields.io/badge/Database-SQLite3%20(11%20Tables)-7c3aed?style=for-the-badge&logo=sqlite)](backend/db.py)
[![Auth: Multi-User Isolation](https://img.shields.io/badge/Auth-PBKDF2%20%2B%20Bearer%20Tokens-f59e0b?style=for-the-badge)](backend/auth.py)

[Overview](#overview) • [Key Features](#key-features) • [Page-by-Page Walkthrough](#page-by-page-walkthrough) • [Backend & API Architecture](#backend--api-architecture) • [Project Structure](#project-structure) • [Getting Started](#getting-started) • [Roadmap](#roadmap)

</div>

---

## Overview

**FinSight** is a full-stack personal financial intelligence platform and wealth management hub tailored for Indian financial ecosystems (INR `₹`, UPI gateways, HDFC/ICICI bank accounts, Zerodha Demat holdings, Credit Cards, Physical Cash Wallet, and Section 80C tax compliance).

It pairs a fast, zero-build **Vanilla HTML5 / CSS3 / SVG / JavaScript** frontend in [`frontend/`](frontend/) with a persistent **Python FastAPI + SQLite3** backend in [`backend/`](backend/), featuring multi-user authentication, isolated per-user financial workspaces, double-entry ledger balance synchronization, and calendar-synced interactive charts.

---

## Key Features

### 🔐 Multi-User Authentication & Account Isolation
- **Login & Registration Hub ([`login.html`](frontend/login.html))**: Dedicated sign-in and account creation interface with instant account switching.
- **Salted PBKDF2-HMAC-SHA256 Password Security ([`backend/auth.py`](backend/auth.py))**: Secure password hashing and token-based sessions stored in SQLite (`users` & `sessions` tables).
- **Isolated Workspaces & Auto-Provisioning**: Every newly registered account automatically receives an isolated starter dataset across rolling 6 calendar months (`seed_new_user_data`).

### 📅 Real-Time Calendar Sync & Interactive SVG Graphs
- **Automatic Calendar Rollover ([`core.js`](frontend/js/core.js))**: `FinSight.calendar` continuously syncs dashboard month pills, analytics trajectories, and transaction modal month dropdowns with the real-world calendar (`new Date()` / `datetime.now()`).
- **Dynamic Weekly & Monthly Charts ([`dashboard.js`](frontend/js/dashboard.js), [`analytics.js`](frontend/js/analytics.js))**:
  - Rolling 6-month Dashboard switcher + `6M Trend` overview and rolling 12-month (`1Y`, `YTD`, `6M`) Analytics trajectory.
  - Populated dummy baselines for every calendar month plus automatic week-bucket placement (`1–7`, `8–14`, `15–21`, `22–28`, `29–end`).
  - Interactive **Series Focus Pills** (`Both` / `Income` / `Spending` on Dashboard; `Both` / `Inflow` / `Outflow` on Analytics) with dynamic Y-axis scaling and highlighted `+₹` delta badges whenever new entries are added.

### 💼 Unified Accounts, Cash Wallet & Double-Entry Ledger
- **Multi-Account Hub ([`accounts.html`](frontend/accounts.html))**: Supports Savings/Salary Bank accounts, Demat/Mutual Funds (Zerodha), Revolving Credit Cards (HDFC Regalia), and **Physical Cash Wallet**, plus linking custom accounts and inter-account transfers.
- **Double-Entry Accounting Invariant ([`transactions.py`](backend/routers/transactions.py))**:
  - Logging an expense automatically deducts Bank/Cash balances or increments Credit Card dues; logging income reverses the direction.
  - Deleting a transaction cleanly reverts its account balance adjustment in both SQLite and the reactive browser store.

### 🎯 Financial Goals Tracking & Allocations
- **Dedicated Goals Hub ([`goals.html`](frontend/goals.html))**: Create savings/investment targets, track percentage completion, allocate funds directly from linked accounts, and audit goal contribution history.

### 📈 Dynamic Category Analytics & Audit Reports
- **Category Spending Distribution ([`analytics.html`](frontend/analytics.html))**: Real-time proportional spending bars that dynamically recalculate and highlight updated categories whenever a transaction is added from any page, plus downloadable `.txt` annual financial audit reports.

### 🧪 FinSight Labs
- **🧾 Smart OCR Bill Scanner ([`bill-scanner.html`](frontend/bill-scanner.html))**: Receipt dropzone, line-item OCR simulation (`POST /api/scanner/parse`), and one-click committing into the verified ledger (`POST /api/scanner/commit`).
- **🪄 Auto-Categorisation Engine ([`auto-categorisation.html`](frontend/auto-categorisation.html))**: Keyword rule builder, active/paused toggles, and live pattern testing (`POST /api/rules/test`).
- **⚡ Payments & UPI Integration ([`payments-integration.html`](frontend/payments-integration.html))**: Gateway toggles (Google Pay, PhonePe, CRED, Paytm, On-Device SMS Engine) and live webhook sync stream simulation.

---

## Page-by-Page Walkthrough

| Page | Controller | Primary Capability |
| :--- | :--- | :--- |
| [`frontend/login.html`](frontend/login.html) | [`js/auth.js`](frontend/js/auth.js) | Sign in, create isolated accounts, and switch between registered profiles. |
| [`frontend/index.html`](frontend/index.html) | [`js/dashboard.js`](frontend/js/dashboard.js) | Net Worth, Monthly Spend, Savings Rate, Budgets, calendar-synced weekly/6M SVG chart, series toggles, recent transactions, and AI insights carousel. |
| [`frontend/transactions.html`](frontend/transactions.html) | [`js/transactions.js`](frontend/js/transactions.js) | Full transaction ledger with live search, category/type/account filters, Cash Wallet support, and CSV/report export. |
| [`frontend/accounts.html`](frontend/accounts.html) | [`js/accounts.js`](frontend/js/accounts.js) | Account cards, number masking toggle, link new account, inter-account transfers, and asset allocation split. |
| [`frontend/goals.html`](frontend/goals.html) | [`js/goals.js`](frontend/js/goals.js) | Goal creation, progress cards, fund contributions (with source account deduction), and contribution history. |
| [`frontend/analytics.html`](frontend/analytics.html) | [`js/analytics.js`](frontend/js/analytics.js) | Financial Health Score, rolling 12M/YTD/6M SVG trajectory, dynamic Category Spending Distribution, target adjustment, and audit download. |
| [`frontend/insights.html`](frontend/insights.html) | [`js/insights.js`](frontend/js/insights.js) | AI financial recommendations with 1-click apply (e.g., ICICI Auto-Sweep activation) and dismiss/reset controls. |
| [`frontend/bill-scanner.html`](frontend/bill-scanner.html) | [`js/bill-scanner.js`](frontend/js/bill-scanner.js) | Receipt OCR parsing simulation and direct ledger import. |
| [`frontend/auto-categorisation.html`](frontend/auto-categorisation.html) | [`js/auto-categorisation.js`](frontend/js/auto-categorisation.js) | Rule management and interactive merchant classification sandbox. |
| [`frontend/payments-integration.html`](frontend/payments-integration.html) | [`js/payments.js`](frontend/js/payments.js) | UPI/card gateway connection management and real-time webhook stream simulation. |

---

## Backend & API Architecture

The Python FastAPI backend ([`backend/main.py`](backend/main.py)) connects to a 13-table SQLite3 database ([`finsight.db`](finsight.db) initialized by [`backend/db.py`](backend/db.py)):

- **Tables**: `users`, `sessions`, `accounts`, `transactions`, `goals`, `goal_contributions`, `transfers`, `rules`, `gateways`, `sync_stream`, `insights`, `analytics_targets`, `scanner_state`.
- **REST Routers (`backend/routers/`)**:
  - `auth.py` — `/api/auth/*` (register, login, logout, me, users, switch)
  - `dashboard.py` — `/api/dashboard/summary`
  - `accounts.py` — `/api/accounts/*`
  - `transactions.py` — `/api/transactions/*`
  - `goals.py` — `/api/goals/*`
  - `transfers.py` — `/api/transfers/*`
  - `analytics.py` — `/api/analytics/*`
  - `rules.py` — `/api/rules/*`
  - `gateways.py` — `/api/gateways/*`
  - `insights.py` — `/api/insights/*`
  - `scanner.py` — `/api/scanner/*`
- **Frontend Sync Layer ([`frontend/js/api.js`](frontend/js/api.js) & [`frontend/js/core.js`](frontend/js/core.js))**: Provides instant reactive UI updates via `FinSight.store` + `localStorage` cache while persisting changes asynchronously to FastAPI/SQLite and resolving pending writes cleanly.

---

## Project Structure

```
FinSight/
├── frontend/                          # All Client HTML, CSS, Assets & JS
│   ├── login.html                     # Sign In, Create Account & Switcher
│   ├── index.html                     # Executive Dashboard & KPI Overview
│   ├── transactions.html              # Full Transactions Ledger & Filters
│   ├── accounts.html                  # Accounts, Cash Wallet & Transfers Hub
│   ├── goals.html                     # Financial Goals & Contributions Hub
│   ├── analytics.html                 # 12M Trajectory & Category Distribution
│   ├── insights.html                  # AI-Driven Advisory & Recommendations
│   ├── bill-scanner.html              # FinSight Labs: OCR Receipt Scanner
│   ├── auto-categorisation.html       # FinSight Labs: Classification Rules
│   ├── payments-integration.html      # FinSight Labs: UPI & Webhook Sync
│   ├── style.css                      # Master CSS Design System
│   ├── logo.svg                       # FinSight Vector Brand Identity
│   └── js/
│       ├── core.js                    # Calendar Engine, Reactive Store & Modals
│       ├── api.js                     # FastAPI REST Client & Auth Headers
│       ├── auth.js                    # Login & Registration Controller
│       ├── dashboard.js               # Dashboard Charts, Series & Month Switcher
│       ├── accounts.js                # Accounts & Inter-Account Transfers
│       ├── transactions.js            # Ledger Search, Filtering & Export
│       ├── goals.js                   # Goals Lifecycle & Allocations
│       ├── analytics.js               # Trajectory SVG & Category Breakdown
│       ├── auto-categorisation.js     # Rule Builder & Pattern Tester
│       ├── bill-scanner.js            # OCR Parser & Ledger Commit
│       ├── insights.js                # Advisory Actions & Persistence
│       └── payments.js                # Gateway Toggles & Sync Stream
├── backend/                           # Python FastAPI Persistent Backend
│   ├── main.py                        # FastAPI App, CORS & Static Mount
│   ├── db.py                          # SQLite3 Schema, Migrations & Seeding
│   ├── auth.py                        # PBKDF2 Hashing & Bearer Token Auth
│   ├── models.py                      # Pydantic v2 Request/Response Schemas
│   └── routers/                       # 11 Modular REST API Routers
├── dev-server.js                      # Zero-Dependency Live Reload Dev Server
├── finsight.db                        # Persistent SQLite3 Database
├── package.json                       # npm Scripts (dev, backend, fullstack)
├── requirements.txt                   # Python Dependencies (fastapi, uvicorn)
└── README.md                          # Project Documentation
```

---

## Getting Started

### 1. Prerequisites
- **Python 3.10+** (verified with Python 3.14)
- **Node.js** (optional, for the live-reloading frontend dev server on port `5500`)

### 2. Install Python Dependencies & Initialize Database
```bash
git clone https://github.com/nikhiltyagi/FinSight.git
cd FinSight

pip3 install -r requirements.txt
python3 backend/db.py
```

### 3. Run the Application

#### Option A — Run Backend + Frontend Together (Recommended)
```bash
npm run fullstack
```
Or start each server in its own terminal:
```bash
# Terminal 1: FastAPI Backend + API (Port 8000)
npm run backend

# Terminal 2: Frontend Live Dev Server (Port 5500)
npm run dev
```
- **Frontend Live Server**: `http://localhost:5500/index.html` (or `http://localhost:5500/login.html`)
- **Backend Direct & API Docs**: `http://127.0.0.1:8000/index.html` and `http://127.0.0.1:8000/docs`

#### Default Demo Credentials
- **Email**: `nikhil@finsight.com`
- **Password**: `password123`

*(Or click **Create Account** on `/login.html` to create your own isolated account.)*

---

## Roadmap

- [x] **Phase 1**: Executive Dashboard with KPI cards and interactive SVG Cashflow charts.
- [x] **Phase 2**: Full Transaction Ledger with search, multi-filter criteria, and Cash Wallet support.
- [x] **Phase 3**: Multi-Bank & Demat representation with inter-account transfers and double-entry balance updates.
- [x] **Phase 4**: Dedicated Financial Goals hub with fund allocations and contribution history.
- [x] **Phase 5**: Analytics & Intelligence with dynamic Category Spending Distribution and audit export.
- [x] **Phase 6**: Persistent Python FastAPI + SQLite3 backend across all hubs.
- [x] **Phase 7**: Multi-user authentication, PBKDF2 password security, and isolated per-account data.
- [x] **Phase 8**: Automatic real-world calendar synchronization and 12-month rolling chart data.
- [ ] **Phase 9**: Live Tesseract.js OCR image extraction and dark-mode theme toggle.

---

## Author & Credits

- **Creator**: [Nikhil Tyagi](https://github.com/nikhiltyagi)
- **Typography**: [Plus Jakarta Sans](https://fonts.google.com/specimen/Plus+Jakarta+Sans)
- **Stack**: Vanilla HTML5 / CSS3 / JavaScript + Python FastAPI + SQLite3

---

<div align="center">
  <sub>FinSight &copy; 2026 Nikhil Tyagi. Crafted for intelligent personal wealth management.</sub>
</div>
