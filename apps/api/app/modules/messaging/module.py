"""Messaging module manifest (planned).

Private threads between students and lecturers, with attachment support.
"""
from __future__ import annotations

from app.core.gateway.types import ModuleManifest

messaging_module = ModuleManifest(
    id="messaging",
    name="Messaging",
    description="Private threads, messages and attachments.",
    version="0.1.0",
    prefix="/messaging",
    tags=("Messaging",),
    status="planned",
    requires=("database", "storage"),
)
