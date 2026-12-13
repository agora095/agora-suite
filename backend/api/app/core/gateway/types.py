"""Gateway contracts shared by every Agora API module.

The backend is a modular monolith: one FastAPI app, but each feature owns its
router, service code and manifest. Modules describe what they provide; adapters
describe how the app talks to Postgres, AI providers, document storage and the
Office conversion engine.
"""
from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass, field
from typing import Any, Literal

from fastapi import APIRouter

AdapterKind = Literal["database", "ai", "office-engine", "storage"]
ModuleStatus = Literal["active", "beta", "planned"]


@dataclass(frozen=True)
class ModuleManifest:
    """Public contract for a feature module."""

    id: str
    name: str
    description: str
    version: str
    router: APIRouter | None = None
    prefix: str = ""
    tags: tuple[str, ...] = field(default_factory=tuple)
    status: ModuleStatus = "active"
    provides: tuple[str, ...] = field(default_factory=tuple)
    requires: tuple[AdapterKind, ...] = field(default_factory=tuple)
    enabled_by_default: bool = True


@dataclass(frozen=True)
class GatewayAdapter:
    """A pluggable implementation of one external capability."""

    id: str
    kind: AdapterKind
    factory: Callable[[], Any]
    priority: int = 0
