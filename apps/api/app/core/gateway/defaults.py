"""Default adapters for the Agora API.

A deployment can register a higher-priority adapter for the same kind (for
example a read replica, a different AI provider, or S3-backed storage) without
changing any feature module.
"""
from __future__ import annotations

import os
from collections.abc import Callable
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from .adapters import AdapterGateway
from .types import GatewayAdapter


@dataclass(frozen=True)
class DatabaseAdapter:
    session_factory: Any
    engine_factory: Callable[[], Any]


@dataclass(frozen=True)
class AiAdapter:
    provider: str
    model: str
    base_url: str
    api_key: str | None
    daily_token_limit: int


@dataclass(frozen=True)
class OfficeEngineAdapter:
    url: str
    timeout_seconds: int = 120


@dataclass(frozen=True)
class StorageAdapter:
    driver: str
    root: str


def _database() -> DatabaseAdapter:
    from app.core.database import get_engine, get_session_factory

    return DatabaseAdapter(
        session_factory=get_session_factory(),
        engine_factory=get_engine,
    )


def _ai() -> AiAdapter:
    from app.core.config import settings

    return AiAdapter(
        provider=settings.ai_provider,
        model=settings.deepseek_model,
        base_url=settings.deepseek_base_url,
        api_key=settings.deepseek_api_key,
        daily_token_limit=settings.ai_daily_token_limit,
    )


def _office_engine() -> OfficeEngineAdapter:
    return OfficeEngineAdapter(
        url=os.getenv("OFFICE_ENGINE_URL", "http://localhost:8100").rstrip("/"),
        timeout_seconds=int(os.getenv("OFFICE_ENGINE_TIMEOUT_SECONDS", "120")),
    )


def _storage() -> StorageAdapter:
    default_root = Path(__file__).resolve().parents[3] / "data" / "office"
    return StorageAdapter(
        driver=os.getenv("OFFICE_STORAGE_DRIVER", "local"),
        root=os.getenv("OFFICE_STORAGE_DIR", str(default_root)),
    )


def register_default_adapters(gateway: AdapterGateway) -> None:
    gateway.register(
        GatewayAdapter(id="postgres", kind="database", priority=100, factory=_database),
        GatewayAdapter(id="deepseek", kind="ai", priority=100, factory=_ai),
        GatewayAdapter(
            id="http-engine", kind="office-engine", priority=100, factory=_office_engine
        ),
        GatewayAdapter(id="local-disk", kind="storage", priority=100, factory=_storage),
    )
