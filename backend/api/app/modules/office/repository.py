"""Database access for Office files."""
from __future__ import annotations

from datetime import UTC, datetime

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.academics import Lecturers
from app.models.office import OfficeDocuments, OfficeDocumentVersions
from app.modules.office.schemas import OfficeFile


class OfficeRepository:
    def __init__(self, db: AsyncSession) -> None:
        self.db = db

    async def lecturer_for_user(self, user_id: str) -> Lecturers | None:
        result = await self.db.execute(select(Lecturers).where(Lecturers.user_id == user_id))
        return result.scalar_one_or_none()

    async def list_files(self, lecturer_id: str) -> list[OfficeDocuments]:
        result = await self.db.execute(
            select(OfficeDocuments)
            .where(
                OfficeDocuments.lecturer_id == lecturer_id,
                OfficeDocuments.deleted_at.is_(None),
            )
            .order_by(OfficeDocuments.updated_at.desc())
        )
        return list(result.scalars().all())

    async def by_client_id(self, lecturer_id: str, client_id: str) -> OfficeDocuments | None:
        result = await self.db.execute(
            select(OfficeDocuments).where(
                OfficeDocuments.lecturer_id == lecturer_id,
                OfficeDocuments.client_id == client_id,
                OfficeDocuments.deleted_at.is_(None),
            )
        )
        return result.scalar_one_or_none()

    async def upsert(
        self,
        *,
        lecturer_id: str,
        created_by: str,
        file: OfficeFile,
    ) -> OfficeDocuments:
        payload = file.model_dump(by_alias=True)
        row = await self.by_client_id(lecturer_id, file.id)
        changed = True
        if row is None:
            row = OfficeDocuments(
                client_id=file.id,
                lecturer_id=lecturer_id,
                title=file.name,
                kind=file.kind,
                content=payload,
                template="blank",
                status="draft",
            )
            self.db.add(row)
        else:
            # Autosave runs every 500 ms; only a real edit should add a version.
            changed = row.content != payload
            row.title = file.name
            row.kind = file.kind
            row.content = payload
            row.updated_at = datetime.now(UTC)

        await self.db.flush()
        if changed:
            await self._write_version(row, created_by, payload)
        return row

    async def soft_delete(self, row: OfficeDocuments) -> None:
        row.deleted_at = datetime.now(UTC)
        await self.db.flush()

    async def _write_version(
        self, row: OfficeDocuments, created_by: str, payload: dict
    ) -> None:
        current = await self.db.scalar(
            select(func.max(OfficeDocumentVersions.version_no)).where(
                OfficeDocumentVersions.office_document_id == row.id
            )
        )
        self.db.add(
            OfficeDocumentVersions(
                office_document_id=row.id,
                version_no=(current or 0) + 1,
                content=payload,
                created_by=created_by,
            )
        )

    @staticmethod
    def to_schema(row: OfficeDocuments) -> OfficeFile:
        payload = dict(row.content or {})
        return OfficeFile(
            id=row.client_id or str(row.id),
            kind=row.kind,
            name=row.title,
            createdAt=payload.get(
                "createdAt", int(row.created_at.timestamp() * 1000) if row.created_at else 0
            ),
            updatedAt=payload.get(
                "updatedAt", int(row.updated_at.timestamp() * 1000) if row.updated_at else 0
            ),
            starred=bool(payload.get("starred", False)),
            data=payload.get("data") or {},
        )


__all__ = ["OfficeRepository"]
