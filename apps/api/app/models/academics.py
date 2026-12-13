"""Academic models."""
from __future__ import annotations

import uuid as _uuid

from sqlalchemy import (  # noqa: F401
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
# People: students
# ---------------------------------------------------------------------
class Students(Base):
    __tablename__ = "students"

    id: Mapped[str] = mapped_column(
        PG_UUID(as_uuid=False), primary_key=True,
        default=lambda: str(_uuid.uuid4())
    )
    user_id: Mapped[str] = mapped_column(
        PG_UUID(as_uuid=False),
        ForeignKey("users.id", ondelete="CASCADE"),
        unique=True, nullable=False,
    )
    matric_no: Mapped[str] = mapped_column(String(50), unique=True, nullable=False)
    department_id: Mapped[str | None] = mapped_column(
        PG_UUID(as_uuid=False),
        ForeignKey("departments.id", ondelete="SET NULL"),
        nullable=True,
    )
    level: Mapped[int] = mapped_column(
        SmallInteger, nullable=False
    )  # 100–900 range enforced by app logic
    admission_year: Mapped[int | None] = mapped_column(Integer, nullable=True)
    created_at: Mapped[str] = mapped_column(
        DateTime(timezone=True), server_default=sql_func.now(), nullable=False
    )


# ---------------------------------------------------------------------
# People: lecturers
# ---------------------------------------------------------------------
class Lecturers(Base):
    __tablename__ = "lecturers"

    id: Mapped[str] = mapped_column(
        PG_UUID(as_uuid=False), primary_key=True,
        default=lambda: str(_uuid.uuid4())
    )
    user_id: Mapped[str] = mapped_column(
        PG_UUID(as_uuid=False),
        ForeignKey("users.id", ondelete="CASCADE"),
        unique=True, nullable=False,
    )
    staff_id: Mapped[str] = mapped_column(String(50), unique=True, nullable=False)
    department_id: Mapped[str | None] = mapped_column(
        PG_UUID(as_uuid=False),
        ForeignKey("departments.id", ondelete="SET NULL"),
        nullable=True,
    )
    title: Mapped[str | None] = mapped_column(String(100), nullable=True)
    created_at: Mapped[str] = mapped_column(
        DateTime(timezone=True), server_default=sql_func.now(), nullable=False
    )


# ---------------------------------------------------------------------
# Academic: departments
# ---------------------------------------------------------------------
class Departments(Base):
    __tablename__ = "departments"

    id: Mapped[str] = mapped_column(
        PG_UUID(as_uuid=False), primary_key=True,
        default=lambda: str(_uuid.uuid4())
    )
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    code: Mapped[str] = mapped_column(String(50), unique=True, nullable=False)
    faculty: Mapped[str | None] = mapped_column(String(200), nullable=True)
    created_at: Mapped[str] = mapped_column(
        DateTime(timezone=True), server_default=sql_func.now(), nullable=False
    )


# ---------------------------------------------------------------------
# Academic: courses
# ---------------------------------------------------------------------
class Courses(Base):
    __tablename__ = "courses"

    id: Mapped[str] = mapped_column(
        PG_UUID(as_uuid=False), primary_key=True,
        default=lambda: str(_uuid.uuid4())
    )
    code: Mapped[str] = mapped_column(String(20), unique=True, nullable=False)
    title: Mapped[str] = mapped_column(String(300), nullable=False)
    department_id: Mapped[str | None] = mapped_column(
        PG_UUID(as_uuid=False),
        ForeignKey("departments.id", ondelete="SET NULL"),
        nullable=True,
    )
    level: Mapped[int] = mapped_column(Integer, nullable=False)
    units: Mapped[int] = mapped_column(Integer, default=2)
    semester: Mapped[str] = mapped_column(
        String(20), nullable=False
    )  # 'first' | 'second'
    session: Mapped[str] = mapped_column(String(20), nullable=False)  # '2025/2026'
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[str] = mapped_column(
        DateTime(timezone=True), server_default=sql_func.now(), nullable=False
    )
    updated_at: Mapped[str] = mapped_column(
        DateTime(timezone=True), server_default=sql_func.now(),
        onupdate=sql_func.now(), nullable=False
    )


# ---------------------------------------------------------------------
# Academic: course_registrations (student ↔ course)
# ---------------------------------------------------------------------
class CourseRegistrations(Base):
    __tablename__ = "course_registrations"

    id: Mapped[str] = mapped_column(
        PG_UUID(as_uuid=False), primary_key=True,
        default=lambda: str(_uuid.uuid4())
    )
    student_id: Mapped[str] = mapped_column(
        PG_UUID(as_uuid=False),
        ForeignKey("students.id", ondelete="CASCADE"),
        nullable=False,
    )
    course_id: Mapped[str] = mapped_column(
        PG_UUID(as_uuid=False),
        ForeignKey("courses.id", ondelete="CASCADE"),
        nullable=False,
    )
    session: Mapped[str] = mapped_column(String(20), nullable=False)
    semester: Mapped[str] = mapped_column(
        String(20), nullable=False
    )  # 'first' | 'second'
    status: Mapped[str] = mapped_column(
        String(20), nullable=False
    )  # 'registered' | 'dropped' | 'completed'
    registered_at: Mapped[str] = mapped_column(
        DateTime(timezone=True), server_default=sql_func.now(), nullable=False
    )
    dropped_at: Mapped[str | None] = mapped_column(DateTime(timezone=True), nullable=True)

    __table_args__ = (
        # One registration per student+course+session+semester
        # SQLAlchemy Unique constraint:
        # (student_id, course_id, session, semester) unique
    )


# ---------------------------------------------------------------------
# Academic: course_lecturers (many-to-many lecturer↔course)
# ---------------------------------------------------------------------
class CourseLecturers(Base):
    __tablename__ = "course_lecturers"

    id: Mapped[str] = mapped_column(
        PG_UUID(as_uuid=False), primary_key=True,
        default=lambda: str(_uuid.uuid4())
    )
    course_id: Mapped[str] = mapped_column(
        PG_UUID(as_uuid=False),
        ForeignKey("courses.id", ondelete="CASCADE"),
        nullable=False,
    )
    lecturer_id: Mapped[str] = mapped_column(
        PG_UUID(as_uuid=False),
        ForeignKey("lecturers.id", ondelete="CASCADE"),
        nullable=False,
    )
    session: Mapped[str] = mapped_column(String(20), nullable=False)
    semester: Mapped[str] = mapped_column(
        String(20), nullable=False
    )  # 'first' | 'second'
    is_primary: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[str] = mapped_column(
        DateTime(timezone=True), server_default=sql_func.now(), nullable=False
    )


# ---------------------------------------------------------------------
# Academic: class_reps (student appointed per course)
# ---------------------------------------------------------------------
class ClassReps(Base):
    __tablename__ = "class_reps"

    id: Mapped[str] = mapped_column(
        PG_UUID(as_uuid=False), primary_key=True,
        default=lambda: str(_uuid.uuid4())
    )
    student_id: Mapped[str] = mapped_column(
        PG_UUID(as_uuid=False),
        ForeignKey("students.id", ondelete="CASCADE"),
        nullable=False,
    )
    course_id: Mapped[str] = mapped_column(
        PG_UUID(as_uuid=False),
        ForeignKey("courses.id", ondelete="CASCADE"),
        nullable=False,
    )
    session: Mapped[str] = mapped_column(String(20), nullable=False)
    semester: Mapped[str] = mapped_column(
        String(20), nullable=False
    )  # 'first' | 'second'
    appointed_by: Mapped[str | None] = mapped_column(
        PG_UUID(as_uuid=False),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    created_at: Mapped[str] = mapped_column(
        DateTime(timezone=True), server_default=sql_func.now(), nullable=False
    )



# ---------------------------------------------------------------------
# Calendar: events
# ---------------------------------------------------------------------
class Events(Base):
    __tablename__ = "events"

    id: Mapped[str] = mapped_column(
        PG_UUID(as_uuid=False), primary_key=True,
        default=lambda: str(_uuid.uuid4())
    )
    course_id: Mapped[str | None] = mapped_column(
        PG_UUID(as_uuid=False),
        ForeignKey("courses.id", ondelete="CASCADE"),
        nullable=True,
    )
    created_by: Mapped[str] = mapped_column(
        PG_UUID(as_uuid=False),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
    )
    title: Mapped[str] = mapped_column(String(300), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    event_type: Mapped[str] = mapped_column(
        String(30), nullable=False
    )  # 'class' | 'test' | 'deadline' | 'office_hours' | 'meeting' | 'personal'
    starts_at: Mapped[str] = mapped_column(
        DateTime(timezone=True), nullable=False
    )
    ends_at: Mapped[str | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    venue: Mapped[str | None] = mapped_column(String(200), nullable=True)
    rrule: Mapped[str | None] = mapped_column(Text, nullable=True)
    visibility: Mapped[str] = mapped_column(
        String(30), nullable=False
    )  # 'course' | 'private' | 'public'
    created_at: Mapped[str] = mapped_column(
        DateTime(timezone=True), server_default=sql_func.now(), nullable=False
    )
    updated_at: Mapped[str] = mapped_column(
        DateTime(timezone=True), server_default=sql_func.now(),
        onupdate=sql_func.now(), nullable=False
    )


# ---------------------------------------------------------------------
# Timetable
# ---------------------------------------------------------------------
class TimetableUploads(Base):
    __tablename__ = "timetable_uploads"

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
    storage_key: Mapped[str | None] = mapped_column(String(500), nullable=True)
    file_name: Mapped[str | None] = mapped_column(String(300), nullable=True)
    mime_type: Mapped[str | None] = mapped_column(String(100), nullable=True)
    status: Mapped[str] = mapped_column(
        String(30), nullable=False
    )  # 'processing' | 'needs_review' | 'published' | 'failed'
    raw_extraction: Mapped[str | None] = mapped_column(JSONB, nullable=True)
    error: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[str] = mapped_column(
        DateTime(timezone=True), server_default=sql_func.now(), nullable=False
    )
    reviewed_at: Mapped[str | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )


class TimetableEntries(Base):
    __tablename__ = "timetable_entries"

    id: Mapped[str] = mapped_column(
        PG_UUID(as_uuid=False), primary_key=True,
        default=lambda: str(_uuid.uuid4())
    )
    course_id: Mapped[str] = mapped_column(
        PG_UUID(as_uuid=False),
        ForeignKey("courses.id", ondelete="CASCADE"),
        nullable=False,
    )
    lecturer_id: Mapped[str | None] = mapped_column(
        PG_UUID(as_uuid=False),
        ForeignKey("lecturers.id", ondelete="SET NULL"),
        nullable=True,
    )
    session: Mapped[str] = mapped_column(String(20), nullable=False)
    semester: Mapped[str] = mapped_column(
        String(20), nullable=False
    )  # 'first' | 'second'
    day_of_week: Mapped[int] = mapped_column(
        Integer, nullable=False
    )  # ISO: 1=Monday … 7=Sunday
    start_time: Mapped[str] = mapped_column(String(10), nullable=False)  # HH:MM
    end_time: Mapped[str] = mapped_column(String(10), nullable=False)  # HH:MM
    venue: Mapped[str | None] = mapped_column(String(200), nullable=True)
    class_group: Mapped[str | None] = mapped_column(String(100), nullable=True)
    source: Mapped[str] = mapped_column(
        String(20), nullable=False
    )  # 'manual' | 'ai_upload'
    status: Mapped[str] = mapped_column(
        String(20), nullable=False
    )  # 'draft' | 'published' | 'flagged'
    upload_id: Mapped[str | None] = mapped_column(
        PG_UUID(as_uuid=False),
        ForeignKey("timetable_uploads.id", ondelete="SET NULL"),
        nullable=True,
    )
    created_by: Mapped[str | None] = mapped_column(
        PG_UUID(as_uuid=False),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    approved_by: Mapped[str | None] = mapped_column(
        PG_UUID(as_uuid=False),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    created_at: Mapped[str] = mapped_column(
        DateTime(timezone=True), server_default=sql_func.now(), nullable=False
    )
    updated_at: Mapped[str] = mapped_column(
        DateTime(timezone=True), server_default=sql_func.now(),
        onupdate=sql_func.now(), nullable=False
    )
