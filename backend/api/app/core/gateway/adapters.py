"""Adapter gateway for external capabilities."""
from __future__ import annotations

from typing import Any

from .types import AdapterKind, GatewayAdapter


class AdapterGateway:
    """Resolve the highest-priority adapter registered for a capability.

    Modules never read vendor settings directly. Swapping Postgres for another
    database, DeepSeek for another model provider, or local disk for S3 becomes
    a registration change.
    """

    def __init__(self) -> None:
        self._adapters: dict[str, GatewayAdapter] = {}

    def register(self, *adapters: GatewayAdapter) -> AdapterGateway:
        for adapter in adapters:
            self._adapters[adapter.id] = adapter
        return self

    def list(self, kind: AdapterKind | None = None) -> list[GatewayAdapter]:
        adapters = list(self._adapters.values())
        if kind is not None:
            adapters = [adapter for adapter in adapters if adapter.kind == kind]
        return sorted(adapters, key=lambda adapter: adapter.priority, reverse=True)

    def resolve(self, kind: AdapterKind, adapter_id: str | None = None) -> Any | None:
        candidates = self.list(kind)
        if adapter_id is not None:
            candidates = [adapter for adapter in candidates if adapter.id == adapter_id]
        if not candidates:
            return None
        return candidates[0].factory()

    def require(self, kind: AdapterKind, adapter_id: str | None = None) -> Any:
        adapter = self.resolve(kind, adapter_id)
        if adapter is None:
            suffix = f' with id "{adapter_id}"' if adapter_id else ""
            raise RuntimeError(f"No {kind} adapter is registered{suffix}")
        return adapter
