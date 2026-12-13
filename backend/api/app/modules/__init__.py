"""Register every Agora API feature module.

The API assembly imports this package once. Adding a module means creating
`app/modules/<id>/module.py` and adding it to the registration list below;
`api/v1.py` and `main.py` stay unchanged. `AGORA_MODULES` can restrict a
deployment to a comma-separated allow-list of module ids.
"""
from __future__ import annotations

from app.core.gateway import module_gateway

from .academics.module import academics_module
from .admin.module import admin_module
from .ai.module import ai_module
from .attendance.module import attendance_module
from .auth.module import auth_module
from .messaging.module import messaging_module
from .notifications.module import notifications_module
from .office.module import office_module

module_gateway.register(
    auth_module,
    office_module,
    academics_module,
    admin_module,
    attendance_module,
    messaging_module,
    notifications_module,
    ai_module,
)

__all__ = ["module_gateway"]
