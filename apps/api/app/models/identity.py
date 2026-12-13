"""Identity models."""
from __future__ import annotations

import uuid as _uuid
from datetime import datetime

from sqlalchemy import (  # noqa: F401
    BigInteger,
    Boolean,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    Interval,
    LargeBinary,
    SmallInteger,
    String,
    Text,
)
from sqlalchemy import func as sql_func
from sqlalchemy.dialects.postgresql import ARRAY, ENUM, JSONB  # noqa: F401
from sqlalchemy.dialects.postgresql import UUID as PG_UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base

# ---------------------------------------------------------------------
# Enum helpers (kept in sync with CHECK constraints in SQL)
# ---------------------------------------------------------------------
RoleName = ENUM("admin", "lecturer", "student", name="roles", create_type=False)
PermissionCode = ENUM(
    "admin.users.read", "admin.users.write", "admin.audit.read", "admin.courses.manage",
    "admin.geofence.manage", "course.read", "roster.read", "document.read",
    "document.write", "document.manage", "attendance.manage", "attendance.checkin",
    "attendance.dispute", "event.manage", "event.personal", "meeting.request",
    "meeting.respond", "message.send", "message.manage", "timetable.upload",
    "timetable.approve", "followup.manage", "followup.respond", "ai.use", "office.use",
    name="permissions", create_type=False,
)


# ---------------------------------------------------------------------
# Core: roles
# ---------------------------------------------------------------------
class Roles(Base):
    __tablename__ = "roles"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(50), unique=True, nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)


# ---------------------------------------------------------------------
# Core: permissions
# ---------------------------------------------------------------------
class Permissions(Base):
    __tablename__ = "permissions"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    code: Mapped[str] = mapped_column(String(100), unique=True, nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)


# ---------------------------------------------------------------------
# Core: role_permissions (junction)
# ---------------------------------------------------------------------
class RolePermissions(Base):
    __tablename__ = "role_permissions"

    role_id: Mapped[int] = mapped_column(
        SmallInteger, ForeignKey("roles.id", ondelete="CASCADE"), primary_key=True
    )
    permission_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("permissions.id", ondelete="CASCADE"), primary_key=True
    )


# ---------------------------------------------------------------------
# People: users (abstract base; concrete subclasses: students, lecturers)
# ---------------------------------------------------------------------
class Users(Base):
    __tablename__ = "users"

    id: Mapped[str] = mapped_column(
        PG_UUID(as_uuid=False), primary_key=True, default=lambda: str(_uuid.uuid4())
    )
    role_id: Mapped[int] = mapped_column(
        SmallInteger, ForeignKey("roles.id"), nullable=False
    )
    account_type: Mapped[str] = mapped_column(
        String(30), nullable=False,
        comment="undergraduate|postgraduate|phd|lecturer"
    )  # FK to roles.id
    login_id: Mapped[str] = mapped_column(String(100), unique=True, nullable=False)
    email: Mapped[str | None] = mapped_column(String(254), unique=True, nullable=True)
    phone: Mapped[str | None] = mapped_column(String(30), nullable=True)
    full_name: Mapped[str] = mapped_column(String(200), nullable=False)
    password_hash: Mapped[str] = mapped_column(String(128), nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    must_change_password: Mapped[bool] = mapped_column(
        Boolean, default=False, nullable=False
    )
    token_version: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    last_login_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[str] = mapped_column(
        DateTime(timezone=True), server_default=sql_func.now(), nullable=False
    )
    updated_at: Mapped[str] = mapped_column(
        DateTime(timezone=True), server_default=sql_func.now(),
        onupdate=sql_func.now(), nullable=False
    )
    deleted_at: Mapped[str | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )



# ---------------------------------------------------------------------
# Auth refresh tokens
# ---------------------------------------------------------------------
class RefreshTokens(Base):
    __tablename__ = "refresh_tokens"

    id: Mapped[str] = mapped_column(
        PG_UUID(as_uuid=False), primary_key=True,
        default=lambda: str(_uuid.uuid4())
    )
    user_id: Mapped[str] = mapped_column(
        PG_UUID(as_uuid=False),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
    )
    token_hash: Mapped[str] = mapped_column(
        String(256), nullable=False
    )  # SHA-256 of the opaque token
    family_id: Mapped[str] = mapped_column(
        PG_UUID(as_uuid=False), nullable=False
    )
    expires_at: Mapped[str] = mapped_column(
        DateTime(timezone=True), nullable=False
    )
    revoked_at: Mapped[str | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    replaced_by: Mapped[str | None] = mapped_column(
        PG_UUID(as_uuid=False), nullable=True
    )
    user_agent: Mapped[str | None] = mapped_column(String(200), nullable=True)
    ip: Mapped[str | None] = mapped_column(String(64), nullable=True)
    created_at: Mapped[str] = mapped_column(
        DateTime(timezone=True), server_default=sql_func.now(), nullable=False
    )




def get_portal_from_role(role_id: int) -> str:
    """Map role_id to portal string. Keep in sync with role_permissions seeds."""
    mapping = {1: "admin", 2: "lecturer", 3: "student"}
    return mapping.get(role_id, "student")
