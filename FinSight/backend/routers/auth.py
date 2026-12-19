"""
FinSight Authentication Router
Handles user registration, login, profile inspection, session invalidation,
and quick multi-account switching.
"""

from fastapi import APIRouter, HTTPException, Depends, Header, status
from typing import List, Dict, Any, Optional
import time
from backend.db import get_db, row_to_user, seed_new_user_data
from backend.auth import (
    hash_password,
    verify_password,
    generate_token,
    get_current_user,
    require_current_user
)
from backend.models import UserRegister, UserLogin, UserResponse, AuthResponse

router = APIRouter(prefix="/api/auth", tags=["Authentication"])

def get_initials(name: str) -> str:
    parts = name.strip().split()
    if len(parts) >= 2:
        return f"{parts[0][0]}{parts[1][0]}".upper()
    elif len(parts) == 1 and len(parts[0]) >= 2:
        return parts[0][:2].upper()
    return "US"

@router.post("/register", response_model=AuthResponse)
def register(payload: UserRegister):
    email = payload.email.strip().lower()
    name = payload.name.strip()
    password = payload.password.strip()

    if not name:
        raise HTTPException(status_code=400, detail="Full name is required")
    if not email or "@" not in email:
        raise HTTPException(status_code=400, detail="Valid email address is required")
    if len(password) < 4:
        raise HTTPException(status_code=400, detail="Password must be at least 4 characters long")

    conn = get_db()
    cursor = conn.cursor()

    # Check if email is already registered
    cursor.execute("SELECT id FROM users WHERE LOWER(email) = ?;", (email,))
    if cursor.fetchone():
        conn.close()
        raise HTTPException(status_code=400, detail="An account with this email already exists. Please sign in.")

    user_id = f"user-{int(time.time() * 1000)}"
    pwd_hash = hash_password(password)
    initials = get_initials(name)

    # Insert user
    cursor.execute("""
    INSERT INTO users (id, name, email, password_hash, avatar_initials)
    VALUES (?, ?, ?, ?, ?);
    """, (user_id, name, email, pwd_hash, initials))

    # Generate session token
    token = generate_token()
    cursor.execute("""
    INSERT INTO sessions (token, user_id)
    VALUES (?, ?);
    """, (token, user_id))

    # Auto-seed personal starter dataset for this account
    seed_new_user_data(conn, user_id, name)
    conn.commit()

    cursor.execute("SELECT * FROM users WHERE id = ?;", (user_id,))
    user_row = cursor.fetchone()
    conn.close()

    return AuthResponse(
        token=token,
        user=row_to_user(user_row),
        message=f"Account created successfully! Welcome, {name}."
    )

@router.post("/login", response_model=AuthResponse)
def login(payload: UserLogin):
    email = payload.email.strip().lower()
    password = payload.password.strip()

    conn = get_db()
    cursor = conn.cursor()

    cursor.execute("SELECT * FROM users WHERE LOWER(email) = ?;", (email,))
    user_row = cursor.fetchone()

    if not user_row or not verify_password(password, user_row["password_hash"]):
        conn.close()
        raise HTTPException(status_code=401, detail="Invalid email or password. Please check your credentials.")

    token = generate_token()
    cursor.execute("""
    INSERT INTO sessions (token, user_id)
    VALUES (?, ?);
    """, (token, user_row["id"]))
    conn.commit()

    user_dict = row_to_user(user_row)
    conn.close()

    return AuthResponse(
        token=token,
        user=user_dict,
        message=f"Welcome back, {user_dict['name']}!"
    )

@router.get("/me", response_model=UserResponse)
def get_me(user: Dict[str, Any] = Depends(require_current_user)):
    return user

@router.post("/logout")
def logout(authorization: Optional[str] = Header(None)):
    if authorization and authorization.startswith("Bearer "):
        token = authorization.split("Bearer ")[1].strip()
        conn = get_db()
        cursor = conn.cursor()
        cursor.execute("DELETE FROM sessions WHERE token = ?;", (token,))
        conn.commit()
        conn.close()
    return {"success": True, "message": "Logged out successfully"}

@router.get("/users", response_model=List[UserResponse])
def list_available_accounts():
    """List system accounts for instant account switching in demo / dev mode."""
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT id, name, email, avatar_initials FROM users ORDER BY created_at ASC;")
    rows = cursor.fetchall()
    conn.close()
    return [row_to_user(r) for r in rows]

@router.post("/switch/{user_id}", response_model=AuthResponse)
def switch_account(user_id: str):
    """Directly switch to another account and obtain a session token."""
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM users WHERE id = ?;", (user_id,))
    user_row = cursor.fetchone()
    if not user_row:
        conn.close()
        raise HTTPException(status_code=404, detail="Account not found")

    token = generate_token()
    cursor.execute("INSERT INTO sessions (token, user_id) VALUES (?, ?);", (token, user_id))
    conn.commit()

    user_dict = row_to_user(user_row)
    conn.close()

    return AuthResponse(
        token=token,
        user=user_dict,
        message=f"Switched to {user_dict['name']}'s account."
    )
