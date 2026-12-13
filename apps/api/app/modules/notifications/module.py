"""Notifications module manifest (planned).

Inbox, push delivery and the daily digest.
"""
from __future__ import annotations

from app.core.gateway.types import ModuleManifest

notifications_module = ModuleManifest(
    id="notifications",
    name="Notifications",
    description="Inbox, push delivery and the daily digest.",
    version="0.1.0",
    prefix="/notifications",
    tags=("Notifications",),
    status="planned",
    provides=("notifications.inbox",),
    requires=("database",),
)
