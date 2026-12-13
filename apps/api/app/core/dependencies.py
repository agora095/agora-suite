"""Reusable authentication and authorization dependencies."""
from __future__ import annotations

from typing import Literal

import jwt
from fastapi import Depends, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_session
from app.core.exceptions import ForbiddenError, UnauthorizedError
from app.core.security import decode_access_token
from app.models.identity import Permissions, RolePermissions, Roles, Users, get_portal_from_role

bearer_scheme = HTTPBearer(auto_error=False)


class UserContext(BaseModel):
    id: str
    role_id: int
    role_name: str
    login_id: str
    full_name: str
    account_type: str
    is_active: bool
    portal: Literal["lecturer", "student", "admin"]
    token_version: int
    email: str | None = None


async def _to_context(db: AsyncSession, user: Users) -> UserContext:
    role = await db.get(Roles, user.role_id)
    return UserContext(
        id=str(user.id),
        role_id=user.role_id,
        role_name=role.name if role else "student",
        login_id=user.login_id,
        full_name=user.full_name,
        account_type=user.account_type,
        is_active=user.is_active,
        portal=get_portal_from_role(user.role_id),
        token_version=user.token_version,
        email=user.email,
    )


def _bearer_token(
    credentials: HTTPAuthorizationCredentials | None,
) -> str:
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise UnauthorizedError("Missing or malformed Authorization header")
    return credentials.credentials


async def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: AsyncSession = Depends(get_session),
) -> UserContext:
    token = _bearer_token(credentials)
    try:
        payload = decode_access_token(token)
    except jwt.PyJWTError as exc:
        raise UnauthorizedError("Invalid or expired access token") from exc

    user_id = payload.get("sub")
    if not user_id:
        raise UnauthorizedError("Token is missing a subject")

    user = await db.get(Users, user_id)
    if user is None or not user.is_active or user.deleted_at is not None:
        raise UnauthorizedError("User is not active")

    # A login increments token_version, revoking tokens issued before it.
    if int(payload.get("ver", -1)) != user.token_version:
        raise UnauthorizedError("Session has been revoked")

    return await _to_context(db, user)


async def optional_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: AsyncSession = Depends(get_session),
) -> UserContext | None:
    if credentials is None:
        return None
    try:
        return await get_current_user(credentials=credentials, db=db)
    except UnauthorizedError:
        return None


async def get_current_lecturer(
    current: UserContext = Depends(get_current_user),
) -> UserContext:
    if current.portal != "lecturer":
        raise ForbiddenError("This endpoint is for lecturers only.")
    return current


async def get_current_student(
    current: UserContext = Depends(get_current_user),
) -> UserContext:
    if current.portal != "student":
        raise ForbiddenError("This endpoint is for students only.")
    return current


async def get_current_admin(
    current: UserContext = Depends(get_current_user),
) -> UserContext:
    if current.portal != "admin":
        raise ForbiddenError("This endpoint is for administrators only.")
    return current


def permission_required(*required_codes: str):
    """Return a dependency that requires every supplied permission code."""

    async def checker(
        current: UserContext = Depends(get_current_user),
        db: AsyncSession = Depends(get_session),
    ) -> UserContext:
        if not required_codes:
            return current

        result = await db.execute(
            select(Permissions.code)
            .join(RolePermissions, RolePermissions.permission_id == Permissions.id)
            .where(
                RolePermissions.role_id == current.role_id,
                Permissions.code.in_(required_codes),
            )
        )
        granted = set(result.scalars().all())
        missing = sorted(set(required_codes) - granted)
        if missing:
            raise ForbiddenError(
                "You do not have permission to perform this action.",
                details={"missing": missing},
            )
        return current

    return checker


__all__ = [
    "UserContext",
    "bearer_scheme",
    "get_current_admin",
    "get_current_lecturer",
    "get_current_student",
    "get_current_user",
    "optional_user",
    "permission_required",
    "status",
]
