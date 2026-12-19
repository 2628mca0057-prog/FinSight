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

def get_current_user(authorization: Optional[str] = Header(None)) -> Dict[str, Any]:
    conn = get_db()
    cursor = conn.cursor()

    if authorization and authorization.startswith("Bearer "):
        token = authorization.split("Bearer ")[1].strip()
        cursor.execute("""
            SELECT u.id, u.name, u.email, u.avatar_initials
            FROM sessions s
            JOIN users u ON s.user_id = u.id
            WHERE s.token = ?
        """, (token,))
        row = cursor.fetchone()
        if row:
            conn.close()
            return {
                "id": row["id"],
                "name": row["name"],
                "email": row["email"],
                "avatarInitials": row["avatar_initials"] or "US"
            }

    # If no token passed or token not found, fallback to demo user for backward compatibility
    cursor.execute("""
        SELECT id, name, email, avatar_initials
        FROM users
        WHERE id = ? OR email = 'nikhil@finsight.com'
        LIMIT 1
    """, (DEMO_USER_ID,))
    demo_row = cursor.fetchone()
    conn.close()

    if demo_row:
        return {
            "id": demo_row["id"],
            "name": demo_row["name"],
            "email": demo_row["email"],
            "avatarInitials": demo_row["avatar_initials"] or "NT"
        }

    # If even demo user doesn't exist yet, return default dict
    return {
        "id": DEMO_USER_ID,
        "name": "Nikhil Tyagi",
        "email": "nikhil@finsight.com",
        "avatarInitials": "NT"
    }

def require_current_user(authorization: Optional[str] = Header(None)) -> Dict[str, Any]:
    """Strict authentication checker - requires a valid bearer token."""
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication token required. Please sign in."
        )

    token = authorization.split("Bearer ")[1].strip()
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
            detail="Invalid or expired session. Please sign in again."
        )

    return {
        "id": row["id"],
        "name": row["name"],
        "email": row["email"],
        "avatarInitials": row["avatar_initials"] or "US"
    }
