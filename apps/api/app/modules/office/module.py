"""Office module manifest.

The Office editor stores files through this API and resolves conversion
engines through the `office-engine` adapter. Removing the module removes the
routes; the adapter stays swappable per deployment.
"""
from __future__ import annotations

from app.core.gateway.types import ModuleManifest

from .router import router

office_module = ModuleManifest(
    id="office",
    name="Office",
    description="Lecturer office files, document versions and conversion engine health.",
    version="1.0.0",
    router=router,
    prefix="/office",
    tags=("Office",),
    status="active",
    provides=("office.files", "office.engine"),
    requires=("database", "office-engine"),
)
