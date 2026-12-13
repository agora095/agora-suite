"""Central module registry for the FastAPI application."""
from __future__ import annotations

import os

from fastapi import APIRouter

from .types import ModuleManifest


def _enabled_module_ids() -> list[str] | None:
    raw = os.getenv("AGORA_MODULES", "").strip()
    if not raw:
        return None
    ids = [module_id.strip() for module_id in raw.split(",") if module_id.strip()]
    return ids or None


class ModuleGateway:
    """One registry for routers, capabilities and per-deployment feature sets.

    A feature is exposed only after it registers here. `api/v1.py` asks the
    gateway to mount the active routers, so adding a feature does not require
    editing the API assembly file.
    """

    def __init__(self) -> None:
        self._modules: dict[str, ModuleManifest] = {}

    def register(self, *modules: ModuleManifest) -> ModuleGateway:
        # Idempotent so repeated imports (tests, reloads) cannot duplicate routes.
        for module in modules:
            self._modules[module.id] = module
        return self

    def get(self, module_id: str) -> ModuleManifest | None:
        return self._modules.get(module_id)

    def list(self) -> list[ModuleManifest]:
        return sorted(self._modules.values(), key=lambda module: module.id)

    def is_enabled(self, module_id: str) -> bool:
        module = self._modules.get(module_id)
        if not module or module.status == "planned":
            return False
        allow_list = _enabled_module_ids()
        if allow_list and module_id not in allow_list:
            return False
        return module.enabled_by_default

    def active(self) -> list[ModuleManifest]:
        return [module for module in self.list() if self.is_enabled(module.id)]

    def include_routers(self, parent: APIRouter) -> None:
        for module in self.active():
            if module.router is None:
                continue
            parent.include_router(
                module.router,
                prefix=module.prefix,
                tags=list(module.tags) or [module.name],
            )

    def capabilities(self) -> list[str]:
        return [
            capability
            for module in self.active()
            for capability in module.provides
        ]

    def required_adapters(self) -> list[dict[str, object]]:
        return [
            {"module": module.id, "adapters": list(module.requires)}
            for module in self.active()
            if module.requires
        ]
