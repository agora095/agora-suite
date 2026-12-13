"""Attendance module manifest (planned).

Session check-in, QR/link joining, geofence validation and exports.
"""
from __future__ import annotations

from app.core.gateway.types import ModuleManifest

attendance_module = ModuleManifest(
    id="attendance",
    name="Attendance",
    description="Session check-in, QR/link joining, geofence checks and exports.",
    version="0.1.0",
    prefix="/attendance",
    tags=("Attendance",),
    status="planned",
    provides=("attendance.sessions",),
    requires=("database",),
)
