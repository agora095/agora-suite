"""Academics module manifest (planned).

Courses, rosters and course documents. The manifest reserves the id, prefix
and adapter requirements so the router can be added without touching the app
assembly.
"""
from __future__ import annotations

from app.core.gateway.types import ModuleManifest

academics_module = ModuleManifest(
    id="academics",
    name="Academics",
    description="Courses, rosters and course documents.",
    version="0.1.0",
    prefix="/academics",
    tags=("Academics",),
    status="planned",
    requires=("database", "storage"),
)
