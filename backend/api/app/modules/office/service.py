"""Office business rules."""
from __future__ import annotations

import asyncio
import json
import urllib.request

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.dependencies import UserContext
from app.core.exceptions import ForbiddenError, NotFoundError
from app.core.gateway import adapter_gateway
from app.modules.office.repository import OfficeRepository
from app.modules.office.schemas import OfficeFile, OfficeWorkspace


class OfficeService:
    def __init__(self, db: AsyncSession) -> None:
        self.db = db
        self.repository = OfficeRepository(db)

    async def _lecturer_id(self, user: UserContext) -> str:
        lecturer = await self.repository.lecturer_for_user(user.id)
        if lecturer is None:
            raise ForbiddenError("Only lecturers can use the Office workspace.")
        return lecturer.id

    async def list_workspace(self, user: UserContext) -> OfficeWorkspace:
        lecturer_id = await self._lecturer_id(user)
        rows = await self.repository.list_files(lecturer_id)
        return OfficeWorkspace(files=[self.repository.to_schema(row) for row in rows])

    async def save_workspace(
        self, user: UserContext, workspace: OfficeWorkspace
    ) -> OfficeWorkspace:
        lecturer_id = await self._lecturer_id(user)
        incoming = {file.id for file in workspace.files}
        saved: dict[str, OfficeFile] = {}
        for file in workspace.files:
            row = await self.repository.upsert(
                lecturer_id=lecturer_id,
                created_by=user.id,
                file=file,
            )
            saved[file.id] = self.repository.to_schema(row)

        # The workspace contract is a full snapshot: files removed in the
        # browser must disappear on the server too, or they return on reload.
        for row in await self.repository.list_files(lecturer_id):
            if (row.client_id or str(row.id)) not in incoming:
                await self.repository.soft_delete(row)

        await self.db.commit()
        return OfficeWorkspace(files=list(saved.values()))

    async def get_file(self, user: UserContext, file_id: str) -> OfficeFile:
        lecturer_id = await self._lecturer_id(user)
        row = await self.repository.by_client_id(lecturer_id, file_id)
        if row is None:
            raise NotFoundError("Office file not found")
        return self.repository.to_schema(row)

    async def save_file(self, user: UserContext, file: OfficeFile) -> OfficeFile:
        lecturer_id = await self._lecturer_id(user)
        row = await self.repository.upsert(
            lecturer_id=lecturer_id,
            created_by=user.id,
            file=file,
        )
        await self.db.commit()
        return self.repository.to_schema(row)

    async def delete_file(self, user: UserContext, file_id: str) -> None:
        lecturer_id = await self._lecturer_id(user)
        row = await self.repository.by_client_id(lecturer_id, file_id)
        if row is None:
            raise NotFoundError("Office file not found")
        await self.repository.soft_delete(row)
        await self.db.commit()


def _read_engine_health(url: str, timeout_seconds: int) -> dict:
    with urllib.request.urlopen(f"{url}/health", timeout=timeout_seconds) as response:
        return json.loads(response.read().decode("utf-8"))


async def engine_health() -> dict:
    """Probe the registered conversion engine without tying the UI to its host."""
    adapter = adapter_gateway.require("office-engine")
    payload = await asyncio.to_thread(
        _read_engine_health, adapter.url, adapter.timeout_seconds
    )
    return {**payload, "url": adapter.url}


__all__ = ["OfficeService", "engine_health"]
