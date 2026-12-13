"""Library models."""
from __future__ import annotations

import uuid as _uuid
from datetime import datetime

from pgvector.sqlalchemy import Vector
from sqlalchemy import (  # noqa: F401
    Boolean,
    Computed,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    Interval,
    LargeBinary,
    SmallInteger,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy import func as sql_func
from sqlalchemy.dialects.postgresql import ARRAY, ENUM, JSONB, TSVECTOR  # noqa: F401
from sqlalchemy.dialects.postgresql import UUID as PG_UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


# ---------------------------------------------------------------------
# Document hosting
# ---------------------------------------------------------------------
class Documents(Base):
    __tablename__ = "documents"

    id: Mapped[str] = mapped_column(
        PG_UUID(as_uuid=False), primary_key=True,
        default=lambda: str(_uuid.uuid4())
    )
    course_id: Mapped[str] = mapped_column(
        PG_UUID(as_uuid=False),
        ForeignKey("courses.id", ondelete="CASCADE"),
        nullable=False,
    )
    uploaded_by: Mapped[str] = mapped_column(
        PG_UUID(as_uuid=False),
        ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=False,
    )
    title: Mapped[str] = mapped_column(String(300), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    doc_type: Mapped[str] = mapped_column(
        String(30), nullable=False
    )  # 'notes' | 'slides' | 'past_question' | 'assignment' | 'other'
    week: Mapped[int | None] = mapped_column(Integer, nullable=True)  # 1..52
    topic: Mapped[str | None] = mapped_column(Text, nullable=True)
    visibility: Mapped[str] = mapped_column(
        String(20), nullable=False
    )  # 'all' | 'private'
    status: Mapped[str] = mapped_column(
        String(20), nullable=False
    )  # 'draft' | 'published' | 'archived'
    current_version_id: Mapped[str | None] = mapped_column(
        PG_UUID(as_uuid=False),
        ForeignKey("document_versions.id", ondelete="SET NULL"),
        nullable=True,
    )
    created_at: Mapped[str] = mapped_column(
        DateTime(timezone=True), server_default=sql_func.now(), nullable=False
    )
    updated_at: Mapped[str] = mapped_column(
        DateTime(timezone=True), server_default=sql_func.now(),
        onupdate=sql_func.now(), nullable=False
    )
    deleted_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )


# ---------------------------------------------------------------------
# Document versions
# ---------------------------------------------------------------------
class DocumentVersions(Base):
    __tablename__ = "document_versions"

    id: Mapped[str] = mapped_column(
        PG_UUID(as_uuid=False), primary_key=True,
        default=lambda: str(_uuid.uuid4())
    )
    document_id: Mapped[str] = mapped_column(
        PG_UUID(as_uuid=False),
        ForeignKey("documents.id", ondelete="CASCADE"),
        nullable=False,
    )
    version_no: Mapped[int] = mapped_column(Integer, nullable=False)
    storage_key: Mapped[str] = mapped_column(String(500), nullable=False)
    file_name: Mapped[str] = mapped_column(String(300), nullable=False)
    mime_type: Mapped[str] = mapped_column(String(100), nullable=False)
    size_bytes: Mapped[int] = mapped_column(Integer, nullable=False)
    checksum: Mapped[str | None] = mapped_column(String(64), nullable=True)
    extracted_text: Mapped[str | None] = mapped_column(Text, nullable=True)
    uploaded_by: Mapped[str] = mapped_column(
        PG_UUID(as_uuid=False),
        ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=False,
    )
    created_at: Mapped[str] = mapped_column(
        DateTime(timezone=True), server_default=sql_func.now(), nullable=False
    )


# ---------------------------------------------------------------------
# Document chunks (for RAG / study companion)
# ---------------------------------------------------------------------
class DocumentChunks(Base):
    __tablename__ = "document_chunks"
    __table_args__ = (
        UniqueConstraint("version_id", "chunk_index", name="document_chunks_version_chunk_uq"),
    )

    id: Mapped[str] = mapped_column(
        PG_UUID(as_uuid=False), primary_key=True,
        default=lambda: str(_uuid.uuid4())
    )
    document_id: Mapped[str] = mapped_column(
        PG_UUID(as_uuid=False),
        ForeignKey("documents.id", ondelete="CASCADE"),
        nullable=False,
    )
    version_id: Mapped[str] = mapped_column(
        PG_UUID(as_uuid=False),
        ForeignKey("document_versions.id", ondelete="CASCADE"),
        nullable=False,
    )
    chunk_index: Mapped[int] = mapped_column(Integer, nullable=False)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    page: Mapped[int | None] = mapped_column(Integer, nullable=True)
    embedding: Mapped[list[float] | None] = mapped_column(
        Vector(1536), nullable=True
    )
    content_tsv: Mapped[str | None] = mapped_column(
        TSVECTOR,
        Computed("to_tsvector('english', coalesce(content, ''))", persisted=True),
        nullable=True,
    )
    created_at: Mapped[str] = mapped_column(
        DateTime(timezone=True), server_default=sql_func.now(), nullable=False
    )
