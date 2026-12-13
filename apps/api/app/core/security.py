"""Password hashing, JWT access tokens and refresh-token helpers.

Refresh tokens are opaque random strings. Only their SHA-256 hash is stored, so
a database leak does not hand an attacker usable sessions.
"""
from __future__ import annotations

import hashlib
import secrets
import threading
import time
import uuid
from datetime import UTC, datetime, timedelta
from typing import Any

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerifyMismatchError

from app.core.config import settings

_password_hasher = PasswordHasher()

ACCESS_TOKEN_TYPE = "access"


# ---------------------------------------------------------------------
# Passwords
# ---------------------------------------------------------------------
def hash_password(plain: str) -> str:
    return _password_hasher.hash(plain)


def verify_password(plain: str, hashed: str) -> bool:
    try:
        return _password_hasher.verify(hashed, plain)
    except (VerifyMismatchError, InvalidHashError, ValueError):
        return False


def needs_rehash(hashed: str) -> bool:
    try:
        return _password_hasher.check_needs_rehash(hashed)
    except (InvalidHashError, ValueError):
        return True


# ---------------------------------------------------------------------
# Access tokens
# ---------------------------------------------------------------------
def make_access_token(subject: str, *, token_version: int = 0) -> str:
    now = datetime.now(UTC)
    payload: dict[str, Any] = {
        "sub": subject,
        "type": ACCESS_TOKEN_TYPE,
        "ver": token_version,
        "iat": now,
        "exp": now + timedelta(minutes=settings.access_token_minutes),
        "jti": secrets.token_hex(16),
    }
    return jwt.encode(payload, settings.jwt_secret, algorithm=settings.jwt_algorithm)


def decode_access_token(token: str) -> dict[str, Any]:
    payload = jwt.decode(
        token,
        settings.jwt_secret,
        algorithms=[settings.jwt_algorithm],
        options={"require": ["sub", "exp", "iat"]},
    )
    if payload.get("type") != ACCESS_TOKEN_TYPE:
        raise jwt.InvalidTokenError("Not an access token")
    return payload


# ---------------------------------------------------------------------
# Refresh tokens
# ---------------------------------------------------------------------
def new_refresh_token() -> str:
    return secrets.token_urlsafe(48)


def hash_refresh_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def new_token_family() -> str:
    return str(uuid.uuid4())


def refresh_token_expiry() -> datetime:
    return datetime.now(UTC) + timedelta(days=settings.refresh_token_days)


# ---------------------------------------------------------------------
# In-process login throttling
#
# Redis is the production store. The limiter is interface-compatible so the
# auth service can swap it without changing route code.
# ---------------------------------------------------------------------
class RateLimiter:
    def __init__(self, max_calls: int, window_seconds: int):
        self.max_calls = max_calls
        self.window = window_seconds
        self._calls: dict[str, list[float]] = {}
        self._lock = threading.Lock()

    def hit(self, identifier: str = "anonymous") -> bool:
        now = time.monotonic()
        with self._lock:
            calls = [
                stamp
                for stamp in self._calls.get(identifier, [])
                if now - stamp < self.window
            ]
            if len(calls) >= self.max_calls:
                self._calls[identifier] = calls
                return False
            calls.append(now)
            self._calls[identifier] = calls
            return True

    def reset(self, identifier: str) -> None:
        with self._lock:
            self._calls.pop(identifier, None)


login_rate_limiter = RateLimiter(
    max_calls=settings.login_rate_limit,
    window_seconds=settings.login_rate_window_seconds,
)

__all__ = [
    "ACCESS_TOKEN_TYPE",
    "decode_access_token",
    "hash_password",
    "hash_refresh_token",
    "login_rate_limiter",
    "make_access_token",
    "needs_rehash",
    "new_refresh_token",
    "new_token_family",
    "refresh_token_expiry",
    "verify_password",
]
