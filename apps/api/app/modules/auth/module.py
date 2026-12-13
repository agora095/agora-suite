"""Authentication module manifest.

Owns portal login, access/refresh tokens and session identity. The router is
defined without a prefix; the manifest supplies `/auth` so the final path is
`/api/v1/auth/...` regardless of how the app is mounted.
"""
from __future__ import annotations

from app.core.gateway.types import ModuleManifest

from .router import router

auth_module = ModuleManifest(
    id="auth",
    name="Authentication",
    description="Portal login, JWT access/refresh rotation, rate limiting and audit hooks.",
    version="1.0.0",
    router=router,
    prefix="/auth",
    tags=("Authentication",),
    status="active",
    provides=("auth.login", "auth.sessions", "auth.rbac"),
    requires=("database",),
)
