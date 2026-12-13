"""Admin module manifest (planned).

User management, roles, audit browsing and institution settings.
"""
from __future__ import annotations

from app.core.gateway.types import ModuleManifest

admin_module = ModuleManifest(
    id="admin",
    name="Administration",
    description="Users, roles, audit trail and institution settings.",
    version="0.1.0",
    prefix="/admin",
    tags=("Admin",),
    status="planned",
    requires=("database",),
)
