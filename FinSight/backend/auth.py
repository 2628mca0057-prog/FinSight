"""
FinSight Authentication Utilities & Dependency Injection
Provides secure PBKDF2 password hashing, bearer token generation, and current user retrieval.
"""

import hashlib
import hmac
import secrets
from typing import Optional, Dict, Any
from fastapi import Header, HTTPException, status
from backend.db import get_db

DEMO_USER_ID = "user-nikhil-demo"

def hash_password(password: str) -> str:
    salt = secrets.token_hex(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 100000)
    return f"{salt}:{dk.hex()}"

def verify_password(password: str, stored_hash: str) -> bool:
    try:
        salt, h = stored_hash.split(":")
        dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 100000)
        return hmac.compare_digest(dk.hex(), h)
    except Exception:
        return False

def generate_token() -> str:
    return f"tok_{secrets.token_hex(24)}"

def require_current_user(authorization: Optional[str] = Header(None)) -> Dict[str, Any]:
    """Strict authentication checker - requires a valid bearer token."""
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication token required. Please sign in.",
            headers={"WWW-Authenticate": "Bearer"}
        )

    token = authorization.split("Bearer ", 1)[1].strip()
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication token required. Please sign in.",
            headers={"WWW-Authenticate": "Bearer"}
        )

    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("""
        SELECT u.id, u.name, u.email, u.avatar_initials
        FROM sessions s
        JOIN users u ON s.user_id = u.id
        WHERE s.token = ?
    """, (token,))
    row = cursor.fetchone()
    conn.close()

    if not row:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired session. Please sign in again.",
            headers={"WWW-Authenticate": "Bearer"}
        )

    return {
        "id": row["id"],
        "name": row["name"],
        "email": row["email"],
        "avatarInitials": row["avatar_initials"] or "US"
    }

def get_current_user(authorization: Optional[str] = Header(None)) -> Dict[str, Any]:
    """Authenticate request strictly using the Bearer session token (never fall back to demo)."""
    return require_current_user(authorization)
