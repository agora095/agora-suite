"""One module registry and one adapter gateway for the Agora API."""
from __future__ import annotations

from .adapters import AdapterGateway
from .defaults import register_default_adapters
from .registry import ModuleGateway

__all__ = [
    "AdapterGateway",
    "ModuleGateway",
    "adapter_gateway",
    "module_gateway",
]

module_gateway = ModuleGateway()
adapter_gateway = AdapterGateway()

register_default_adapters(adapter_gateway)
