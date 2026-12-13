"""Office workspace snapshot rules that do not need PostgreSQL."""
from __future__ import annotations

from types import SimpleNamespace as Row

from app.core.dependencies import UserContext
from app.modules.office.schemas import OfficeFile, OfficeWorkspace
from app.modules.office.service import OfficeService


class FakeDB:
    def __init__(self) -> None:
        self.committed = False

    async def commit(self) -> None:
        self.committed = True


class FakeRepository:
    def __init__(self, rows: list[Row]) -> None:
        self.rows = rows
        self.deleted: list[Row] = []

    async def lecturer_for_user(self, user_id: str) -> Row:
        return Row(id="lec-1")

    async def list_files(self, lecturer_id: str) -> list[Row]:
        return list(self.rows)

    async def upsert(self, *, lecturer_id: str, created_by: str, file: OfficeFile) -> Row:
        return Row(
            id=f"row-{file.id}",
            client_id=file.id,
            kind=file.kind,
            title=file.name,
            content=file.model_dump(by_alias=True),
            created_at=None,
            updated_at=None,
        )

    async def soft_delete(self, row: Row) -> None:
        self.deleted.append(row)

    @staticmethod
    def to_schema(row: Row) -> OfficeFile:
        payload = row.content or {}
        return OfficeFile(
            id=row.client_id,
            kind=row.kind,
            name=row.title,
            createdAt=payload.get("createdAt", 0),
            updatedAt=payload.get("updatedAt", 0),
            starred=payload.get("starred", False),
            data=payload.get("data") or {},
        )


def _user() -> UserContext:
    return UserContext(
        id="user-1",
        role_id=2,
        role_name="lecturer",
        login_id="STF-CS-001",
        full_name="Dr. Ada Obi",
        account_type="lecturer",
        is_active=True,
        portal="lecturer",
        token_version=1,
    )


def _file(file_id: str, name: str = "Notes") -> OfficeFile:
    return OfficeFile(
        id=file_id,
        kind="doc",
        name=name,
        createdAt=1,
        updatedAt=2,
        starred=False,
        data={},
    )


def _row(file_id: str, name: str) -> Row:
    return Row(
        id=f"row-{file_id}",
        client_id=file_id,
        kind="doc",
        title=name,
        content=_file(file_id, name).model_dump(by_alias=True),
        created_at=None,
        updated_at=None,
    )


async def test_workspace_save_soft_deletes_files_missing_from_the_snapshot() -> None:
    kept = _row("keep", "Notes")
    removed = _row("removed", "Old notes")

    service = OfficeService(db=FakeDB())  # type: ignore[arg-type]
    service.repository = FakeRepository([kept, removed])  # type: ignore[assignment]

    workspace = await service.save_workspace(
        _user(), OfficeWorkspace(files=[_file("keep")])
    )

    assert [file.id for file in workspace.files] == ["keep"]
    assert service.repository.deleted == [removed]
    assert service.db.committed  # type: ignore[attr-defined]


async def test_workspace_save_keeps_every_file_in_the_snapshot() -> None:
    first = _row("first", "One")
    second = _row("second", "Two")

    service = OfficeService(db=FakeDB())  # type: ignore[arg-type]
    service.repository = FakeRepository([first, second])  # type: ignore[assignment]

    workspace = await service.save_workspace(
        _user(), OfficeWorkspace(files=[_file("first", "One"), _file("second", "Two")])
    )

    assert {file.id for file in workspace.files} == {"first", "second"}
    assert service.repository.deleted == []
