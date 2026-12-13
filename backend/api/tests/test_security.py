"""Password, token and refresh-token primitives."""
from __future__ import annotations

import hashlib

import jwt
import pytest

from app.core.config import settings
from app.core.security import (
    decode_access_token,
    hash_password,
    hash_refresh_token,
    make_access_token,
    new_refresh_token,
    verify_password,
)


def test_argon2_password_roundtrip() -> None:
    hashed = hash_password("AgoraDemo123!")
    assert hashed.startswith("$argon2id$")
    assert verify_password("AgoraDemo123!", hashed)
    assert not verify_password("wrong-password", hashed)


def test_access_token_roundtrip_and_type() -> None:
    token = make_access_token("user-123", token_version=4)
    payload = decode_access_token(token)
    assert payload["sub"] == "user-123"
    assert payload["ver"] == 4

    refresh = jwt.encode(
        {"sub": "user-123", "type": "refresh", "iat": payload["iat"], "exp": payload["exp"]},
        settings.jwt_secret,
        algorithm=settings.jwt_algorithm,
    )
    with pytest.raises(jwt.InvalidTokenError):
        decode_access_token(refresh)


def test_refresh_tokens_are_opaque_and_hashed() -> None:
    token = new_refresh_token()
    assert len(token) > 40
    assert hash_refresh_token(token) == hashlib.sha256(token.encode()).hexdigest()
    assert hash_refresh_token(token) != token
