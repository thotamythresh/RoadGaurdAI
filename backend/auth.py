import hashlib
import logging
import os
import re
import secrets
from datetime import datetime, timedelta, timezone
from typing import Annotated, Literal

import mysql.connector
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerifyMismatchError
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, ConfigDict, EmailStr, Field, StrictBool, field_validator, model_validator

from database import get_connection

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/auth", tags=["authentication"])

PASSWORD_HASHER = PasswordHasher(time_cost=2, memory_cost=19_456, parallelism=1)
_DUMMY_PASSWORD_HASH = PASSWORD_HASHER.hash(secrets.token_urlsafe(32))
_USERNAME_PATTERN = re.compile(r"^[a-z0-9_.-]{3,32}$")
_SESSION_COOKIE = "roadguardai_session"
_REMEMBER_SESSION_SECONDS = 30 * 24 * 60 * 60
_SHORT_SESSION_SECONDS = 12 * 60 * 60
_RATE_LIMIT_ATTEMPTS = 5
_RATE_LIMIT_WINDOW_MINUTES = 15
_COOKIE_SECURE = (
    os.getenv("COOKIE_SECURE", "").strip().lower() == "true"
    or os.getenv("APP_ENV", "development").strip().lower() == "production"
)


class RegisterRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=False)

    full_name: str = Field(min_length=1, max_length=120)
    email: EmailStr
    username: str = Field(min_length=3, max_length=32)
    password: str = Field(min_length=12, max_length=128)
    confirm_password: str = Field(min_length=12, max_length=128)
    terms_accepted: StrictBool

    @field_validator("full_name")
    @classmethod
    def normalize_full_name(cls, value: str) -> str:
        normalized = " ".join(value.split())
        if not normalized:
            raise ValueError("Full name is required")
        return normalized

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: EmailStr) -> str:
        return str(value).strip().casefold()

    @field_validator("username")
    @classmethod
    def normalize_username(cls, value: str) -> str:
        normalized = value.strip().casefold()
        if not _USERNAME_PATTERN.fullmatch(normalized):
            raise ValueError(
                "Username must be 3–32 characters using letters, numbers, dots, underscores, or hyphens"
            )
        return normalized

    @model_validator(mode="after")
    def validate_registration(self):
        if self.password != self.confirm_password:
            raise ValueError("Passwords do not match")
        if not self.terms_accepted:
            raise ValueError("You must accept the Terms & Conditions")
        return self


class LoginRequest(BaseModel):
    identifier: str = Field(min_length=1, max_length=254)
    password: str = Field(min_length=1, max_length=128)
    remember_me: StrictBool = False

    @field_validator("identifier")
    @classmethod
    def normalize_identifier(cls, value: str) -> str:
        normalized = value.strip().casefold()
        if not normalized:
            raise ValueError("Email or username is required")
        return normalized


class PublicUser(BaseModel):
    id: int
    full_name: str
    username: str
    email: EmailStr
    role: Literal["user", "admin"]


def _public_user(row: dict) -> dict:
    return {
        "id": int(row["id"]),
        "full_name": row["full_name"],
        "username": row["username"],
        "email": row["email"],
        "role": row["role"],
    }


def _database_connection():
    connection = get_connection()
    if connection is None:
        raise HTTPException(
            status_code=503,
            detail="Database connection unavailable",
        )
    return connection


def _token_digest(token: str) -> str:
    return hashlib.sha256(token.encode("ascii")).hexdigest()


def _rate_digest(value: str) -> str:
    return hashlib.sha256(value.encode("utf-8")).hexdigest()


def _is_login_rate_limited(cursor, ip_hash: str, identifier_hash: str) -> bool:
    cursor.execute(
        """
        SELECT locked_until IS NOT NULL AND locked_until > UTC_TIMESTAMP() AS is_locked
        FROM auth_login_attempts
        WHERE ip_hash = %s AND identifier_hash = %s
        """,
        (ip_hash, identifier_hash),
    )
    row = cursor.fetchone()
    return bool(row and row["is_locked"])


def _record_failed_login(cursor, ip_hash: str, identifier_hash: str) -> bool:
    cursor.execute(
        """
        INSERT INTO auth_login_attempts (
            ip_hash, identifier_hash, attempts, window_started_at
        )
        VALUES (%s, %s, 1, UTC_TIMESTAMP())
        ON DUPLICATE KEY UPDATE
            attempts = IF(
                window_started_at < DATE_SUB(UTC_TIMESTAMP(), INTERVAL 15 MINUTE),
                1,
                attempts + 1
            ),
            locked_until = IF(
                window_started_at < DATE_SUB(UTC_TIMESTAMP(), INTERVAL 15 MINUTE),
                NULL,
                locked_until
            ),
            window_started_at = IF(
                window_started_at < DATE_SUB(UTC_TIMESTAMP(), INTERVAL 15 MINUTE),
                UTC_TIMESTAMP(),
                window_started_at
            )
        """,
        (ip_hash, identifier_hash),
    )
    cursor.execute(
        """
        SELECT attempts
        FROM auth_login_attempts
        WHERE ip_hash = %s AND identifier_hash = %s
        """,
        (ip_hash, identifier_hash),
    )
    row = cursor.fetchone()
    is_limited = bool(row and int(row["attempts"]) >= _RATE_LIMIT_ATTEMPTS)
    if is_limited:
        cursor.execute(
            """
            UPDATE auth_login_attempts
            SET locked_until = DATE_ADD(UTC_TIMESTAMP(), INTERVAL 15 MINUTE)
            WHERE ip_hash = %s AND identifier_hash = %s
            """,
            (ip_hash, identifier_hash),
        )
    return is_limited


def _issue_session(cursor, user_id: int, remember_me: bool, response: Response) -> None:
    lifetime = (
        _REMEMBER_SESSION_SECONDS if remember_me else _SHORT_SESSION_SECONDS
    )
    expires_at = datetime.now(timezone.utc).replace(tzinfo=None) + timedelta(
        seconds=lifetime
    )
    token = secrets.token_urlsafe(32)
    cursor.execute(
        """
        INSERT INTO auth_sessions (token_hash, user_id, expires_at)
        VALUES (%s, %s, %s)
        """,
        (_token_digest(token), user_id, expires_at),
    )
    cookie_options = {
        "key": _SESSION_COOKIE,
        "value": token,
        "httponly": True,
        "secure": _COOKIE_SECURE,
        "samesite": "lax",
        "path": "/",
    }
    if remember_me:
        cookie_options["max_age"] = lifetime
    response.set_cookie(**cookie_options)


def get_current_user(request: Request) -> dict:
    token = request.cookies.get(_SESSION_COOKIE)
    if not token or len(token) > 128:
        raise HTTPException(status_code=401, detail="Authentication required")

    connection = _database_connection()
    cursor = None
    try:
        cursor = connection.cursor(dictionary=True)
        cursor.execute(
            """
            SELECT users.id, users.full_name, users.username, users.email, users.role
            FROM auth_sessions
            INNER JOIN users ON users.id = auth_sessions.user_id
            WHERE auth_sessions.token_hash = %s
              AND auth_sessions.expires_at > UTC_TIMESTAMP()
            """,
            (_token_digest(token),),
        )
        user = cursor.fetchone()
        if user is None:
            raise HTTPException(status_code=401, detail="Session expired; please sign in again")
        return _public_user(user)
    finally:
        if cursor:
            cursor.close()
        connection.close()


@router.post("/register", status_code=201)
def register(data: RegisterRequest):
    password_hash = PASSWORD_HASHER.hash(data.password)
    connection = _database_connection()
    cursor = None
    try:
        cursor = connection.cursor(dictionary=True)
        cursor.execute(
            "SELECT id FROM users WHERE email = %s OR username = %s LIMIT 1",
            (str(data.email), data.username),
        )
        if cursor.fetchone():
            raise HTTPException(
                status_code=409,
                detail="Email or username is already registered",
            )

        cursor.execute(
            """
            INSERT INTO users (full_name, username, email, password_hash)
            VALUES (%s, %s, %s, %s)
            """,
            (data.full_name, data.username, str(data.email), password_hash),
        )
        user_id = int(cursor.lastrowid)
        connection.commit()
        return {
            "message": "Account created successfully",
            "user": {
                "id": user_id,
                "full_name": data.full_name,
                "username": data.username,
                "email": str(data.email),
                "role": "user",
            },
        }
    except HTTPException:
        connection.rollback()
        raise
    except mysql.connector.Error as error:
        connection.rollback()
        if error.errno == 1062:
            raise HTTPException(
                status_code=409,
                detail="Email or username is already registered",
            ) from error
        logger.exception("MySQL error while registering an account")
        raise HTTPException(status_code=503, detail="Account registration is unavailable") from error
    finally:
        if cursor:
            cursor.close()
        connection.close()


@router.post("/login")
def login(data: LoginRequest, request: Request, response: Response):
    ip_address = request.client.host if request.client else "unknown"
    ip_hash = _rate_digest(ip_address)
    identifier_hash = _rate_digest(data.identifier)
    connection = _database_connection()
    cursor = None
    try:
        cursor = connection.cursor(dictionary=True)
        if _is_login_rate_limited(cursor, ip_hash, identifier_hash):
            raise HTTPException(
                status_code=429,
                detail="Too many sign-in attempts. Try again in 15 minutes.",
                headers={"Retry-After": str(_RATE_LIMIT_WINDOW_MINUTES * 60)},
            )

        cursor.execute(
            """
            SELECT id, full_name, username, email, password_hash, role
            FROM users
            WHERE email = %s OR username = %s
            LIMIT 1
            """,
            (data.identifier, data.identifier),
        )
        user = cursor.fetchone()
        stored_hash = user["password_hash"] if user else _DUMMY_PASSWORD_HASH
        password_matches = False
        try:
            password_matches = PASSWORD_HASHER.verify(stored_hash, data.password)
        except (VerifyMismatchError, InvalidHashError):
            password_matches = False

        if not user or not password_matches:
            is_limited = _record_failed_login(cursor, ip_hash, identifier_hash)
            connection.commit()
            if is_limited:
                raise HTTPException(
                    status_code=429,
                    detail="Too many sign-in attempts. Try again in 15 minutes.",
                    headers={"Retry-After": str(_RATE_LIMIT_WINDOW_MINUTES * 60)},
                )
            raise HTTPException(status_code=401, detail="Invalid email/username or password")

        cursor.execute(
            "DELETE FROM auth_login_attempts WHERE ip_hash = %s AND identifier_hash = %s",
            (ip_hash, identifier_hash),
        )
        if PASSWORD_HASHER.check_needs_rehash(stored_hash):
            cursor.execute(
                "UPDATE users SET password_hash = %s WHERE id = %s",
                (PASSWORD_HASHER.hash(data.password), user["id"]),
            )
        _issue_session(cursor, int(user["id"]), data.remember_me, response)
        connection.commit()
        return {"message": "Signed in successfully", "user": _public_user(user)}
    except HTTPException:
        if connection.in_transaction:
            connection.rollback()
        raise
    except mysql.connector.Error as error:
        connection.rollback()
        logger.exception("MySQL error while signing in")
        raise HTTPException(status_code=503, detail="Sign-in is temporarily unavailable") from error
    finally:
        if cursor:
            cursor.close()
        connection.close()


@router.post("/logout")
def logout(request: Request, response: Response):
    token = request.cookies.get(_SESSION_COOKIE)
    if token and len(token) <= 128:
        connection = _database_connection()
        cursor = None
        try:
            cursor = connection.cursor()
            cursor.execute(
                "DELETE FROM auth_sessions WHERE token_hash = %s",
                (_token_digest(token),),
            )
            connection.commit()
        except mysql.connector.Error as error:
            connection.rollback()
            logger.exception("MySQL error while ending a session")
            raise HTTPException(status_code=503, detail="Sign-out is temporarily unavailable") from error
        finally:
            if cursor:
                cursor.close()
            connection.close()

    response.delete_cookie(
        key=_SESSION_COOKIE,
        path="/",
        httponly=True,
        secure=_COOKIE_SECURE,
        samesite="lax",
    )
    return {"message": "Signed out successfully"}


@router.get("/me", response_model=PublicUser)
def get_me(current_user: Annotated[dict, Depends(get_current_user)]):
    return current_user


def validate_request_origin(request: Request, allowed_origins: set[str]) -> None:
    origin = request.headers.get("origin")
    if origin and origin not in allowed_origins:
        raise HTTPException(status_code=403, detail="Untrusted request origin")
