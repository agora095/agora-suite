"""Auth request and response schemas."""
from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

Portal = Literal["lecturer", "student", "admin"]


class LoginRequest(BaseModel):
    login_id: str = Field(min_length=1, max_length=100)
    password: str = Field(min_length=1, max_length=256)
    account_type: str | None = Field(default=None, max_length=30)


# Kept as an alias for older imports.
LoginCreds = LoginRequest


class RefreshRequest(BaseModel):
    refresh_token: str = Field(min_length=16)


class LogoutRequest(BaseModel):
    refresh_token: str | None = None


class UserSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    login_id: str
    full_name: str
    portal: Portal
    account_type: str
    email: str | None = None


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    expires_in: int
    portal: Portal
    user: UserSummary


__all__ = [
    "LoginCreds",
    "LoginRequest",
    "LogoutRequest",
    "Portal",
    "RefreshRequest",
    "TokenResponse",
    "UserSummary",
]
