"""
Agora API — v1 router.

Feature routers are not imported here directly. `app.modules` registers each
module manifest with the module gateway, and the gateway mounts the active
ones under /api/v1. Adding a feature changes `app/modules/index` only; this
file stays the same.
"""
from fastapi import APIRouter

import app.modules  # noqa: F401 - registers every feature manifest
from app.core.gateway import adapter_gateway, module_gateway

api_v1_router = APIRouter(prefix="/v1", tags=["Agora API v1"])


@api_v1_router.get("/", include_in_schema=False, tags=["Root"])
async def v1_root():
    """List every registered module, its status and its mount point."""
    return {
        "message": "Agora API v1",
        "modules": [
            {
                "id": module.id,
                "name": module.name,
                "status": module.status,
                "path": f"/api/v1{module.prefix}" if module.prefix else "/api/v1",
            }
            for module in module_gateway.list()
        ],
        "active": [module.id for module in module_gateway.active()],
        "adapter_kinds": sorted({adapter.kind for adapter in adapter_gateway.list()}),
    }


# The gateway owns router mounting; order follows the registration list.
module_gateway.include_routers(api_v1_router)

# Backwards-compatible name for older imports.
api_router = api_v1_router

__all__ = ["api_v1_router", "api_router"]
