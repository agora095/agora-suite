"""Office API schemas.

The browser workspace uses camelCase keys. The API keeps those names on the
wire while storing the same document in PostgreSQL JSONB.
"""
from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field

FileKind = Literal["doc", "sheet", "slides"]


class OfficeFile(BaseModel):
    model_config = ConfigDict(populate_by_name=True, extra="allow")

    id: str = Field(min_length=1, max_length=80)
    kind: FileKind
    name: str = Field(min_length=1, max_length=300)
    created_at: int = Field(alias="createdAt")
    updated_at: int = Field(alias="updatedAt")
    starred: bool = False
    data: dict[str, Any] = Field(default_factory=dict)


class OfficeWorkspace(BaseModel):
    files: list[OfficeFile] = Field(default_factory=list)


class DeleteResult(BaseModel):
    deleted: bool = True
    file_id: str


__all__ = ["DeleteResult", "FileKind", "OfficeFile", "OfficeWorkspace"]
