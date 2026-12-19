"""
FinSight Main Backend Application (FastAPI)
Connects all page routers, configures CORS, and provides health check & static hosting.
"""

import os
from pathlib import Path
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from backend.db import init_db
from backend.routers import (
    auth,
    accounts,
    transactions,
    goals,
    transfers,
    rules,
    gateways,
    insights,
    analytics,
    scanner,
    dashboard,
    budgets
)

PROJECT_ROOT = Path(__file__).resolve().parent.parent

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Ensure database tables and seeds are initialized
    init_db()
    yield

app = FastAPI(
    title="FinSight Core Backend API",
    description="Persistent SQLite relational backend for FinSight Personal Financial Intelligence Hub",
    version="1.0.0",
    lifespan=lifespan
)

DEFAULT_ALLOWED_ORIGINS = [
    "http://localhost:5500",
    "http://127.0.0.1:5500",
    "http://localhost:5501",
    "http://127.0.0.1:5501",
    "http://localhost:8000",
    "http://127.0.0.1:8000",
]
_env_origins = os.environ.get("FINSIGHT_CORS_ORIGINS", "")
ALLOWED_ORIGINS = [o.strip() for o in _env_origins.split(",") if o.strip()] or DEFAULT_ALLOWED_ORIGINS

# Explicit CORS policy: whitelist frontend origins, disallow wildcard + credentials
app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=False,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "Accept"],
)

# Register All API Routers
app.include_router(auth.router)
app.include_router(dashboard.router)
app.include_router(accounts.router)
app.include_router(transactions.router)
app.include_router(goals.router)
app.include_router(transfers.router)
app.include_router(rules.router)
app.include_router(gateways.router)
app.include_router(insights.router)
app.include_router(analytics.router)
app.include_router(scanner.router)
app.include_router(budgets.router)

@app.get("/api/health")
def health_check():
    return {
        "status": "healthy",
        "engine": "FastAPI + SQLite3 (finsight.db)",
        "version": "1.0.0"
    }

# Mount static files to allow serving frontend directly from port 8000 as well
app.mount("/", StaticFiles(directory=str(PROJECT_ROOT / "frontend"), html=True), name="static")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("backend.main:app", host="127.0.0.1", port=8000, reload=True)

