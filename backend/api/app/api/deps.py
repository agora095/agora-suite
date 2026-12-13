"""Backwards-compatible import surface for auth dependencies.

Feature code should import from ``app.core.dependencies``. This module remains
so existing modules and tests keep working while they migrate.
"""
from app.core.dependencies import (  # noqa: F401
    UserContext,
    bearer_scheme,
    get_current_admin,
    get_current_lecturer,
    get_current_student,
    get_current_user,
    optional_user,
    permission_required,
)

# Older code referenced this name for the lecturer portal.
OAuth2PasswordBearerAuto = bearer_scheme

__all__ = [
    "OAuth2PasswordBearerAuto",
    "UserContext",
    "bearer_scheme",
    "get_current_admin",
    "get_current_lecturer",
    "get_current_student",
    "get_current_user",
    "optional_user",
    "permission_required",
]
