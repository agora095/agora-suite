"""Classroom models."""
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
# Geolocator: geofences
# ---------------------------------------------------------------------
class Geofences(Base):
    __tablename__ = "geofences"

    id: Mapped[str] = mapped_column(
        PG_UUID(as_uuid=False), primary_key=True,
        default=lambda: str(_uuid.uuid4())
    )
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    kind: Mapped[str] = mapped_column(
        String(30), nullable=False
    )  # 'hall' | 'office' | 'building' | 'campus'
    campus: Mapped[str | None] = mapped_column(String(200), nullable=True)
    center_lat: Mapped[float | None] = mapped_column(
        nullable=True
    )  # degrees, -90..90
    center_lng: Mapped[float | None] = mapped_column(
        nullable=True
    )  # degrees, -180..180
    radius_m: Mapped[int | None] = mapped_column(
        Integer, nullable=True
    )  # metres
    polygon: Mapped[str | None] = mapped_column(
        Text, nullable=True
    )  # JSONB stored as TEXT in some ORMs: [[lng,lat],...]
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[str] = mapped_column(
        DateTime(timezone=True), server_default=sql_func.now(), nullable=False
    )


# ---------------------------------------------------------------------
# Geolocator: lecturer_status
# ---------------------------------------------------------------------
class LecturerStatus(Base):
    __tablename__ = "lecturer_status"

    lecturer_id: Mapped[str] = mapped_column(
        PG_UUID(as_uuid=False),
        ForeignKey("lecturers.id", ondelete="CASCADE"),
        primary_key=True,
    )
    status: Mapped[str] = mapped_column(
        String(30 ), nullable=False
    )  # 'in_class' | 'in_office' | 'away' | 'unavailable'
    geofence_id: Mapped[str | None] = mapped_column(
        PG_UUID(as_uuid=False),
        ForeignKey("geofences.id", ondelete="SET NULL"),
        nullable=True,
    )
    coarse_label: Mapped[str | None] = mapped_column(String(200), nullable=True)
    source: Mapped[str] = mapped_column(
        String(30), nullable=False
    )  # 'manual' | 'gps'
    sharing_expires_at: Mapped[str | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    updated_at: Mapped[str] = mapped_column(
        DateTime(timezone=True), server_default=sql_func.now(),
        onupdate=sql_func.now(), nullable=False
    )


# ---------------------------------------------------------------------
# Location points (coarse, expiring)
# ---------------------------------------------------------------------
class LocationPoints(Base):
    __tablename__ = "location_points"

    id: Mapped[str] = mapped_column(
        PG_UUID(as_uuid=False), primary_key=True,
        default=lambda: str(_uuid.uuid4())
    )
    lecturer_id: Mapped[str] = mapped_column(
        PG_UUID(as_uuid=False),
        ForeignKey("lecturers.id", ondelete="CASCADE"),
        nullable=False,
    )
    geofence_id: Mapped[str | None] = mapped_column(
        PG_UUID(as_uuid=False),
        ForeignKey("geofences.id", ondelete="SET NULL"),
        nullable=True,
    )
    coarse_label: Mapped[str | None] = mapped_column(String(200), nullable=True)
    recorded_at: Mapped[str] = mapped_column(
        DateTime(timezone=True), server_default=sql_func.now(), nullable=False
    )
    expires_at: Mapped[str] = mapped_column(
        DateTime(timezone=True), nullable=False
    )


# ---------------------------------------------------------------------
# Meetings
# ---------------------------------------------------------------------
class MeetingRequests(Base):
    __tablename__ = "meeting_requests"

    id: Mapped[str] = mapped_column(
        PG_UUID(as_uuid=False), primary_key=True,
        default=lambda: str(_uuid.uuid4())
    )
    student_id: Mapped[str] = mapped_column(
        PG_UUID(as_uuid=False),
        ForeignKey("students.id", ondelete="CASCADE"),
        nullable=False,
    )
    lecturer_id: Mapped[str] = mapped_column(
        PG_UUID(as_uuid=False),
        ForeignKey("lecturers.id", ondelete="CASCADE"),
        nullable=False,
    )
    course_id: Mapped[str | None] = mapped_column(
        PG_UUID(as_uuid=False),
        ForeignKey("courses.id", ondelete="SET NULL"),
        nullable=True,
    )
    requested_start: Mapped[str] = mapped_column(
        DateTime(timezone=True), nullable=False
    )
    requested_end: Mapped[str] = mapped_column(
        DateTime(timezone=True), nullable=False
    )
    reason: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[str] = mapped_column(
        String(30), nullable=False
    )  # 'pending' | 'accepted' | 'declined' | 'rescheduled' | 'cancelled'
    proposed_start: Mapped[str | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    proposed_end: Mapped[str | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    response_note: Mapped[str | None] = mapped_column(Text, nullable=True)
    event_id: Mapped[str | None] = mapped_column(
        PG_UUID(as_uuid=False),
        ForeignKey("events.id", ondelete="SET NULL"),
        nullable=True,
    )
    created_at: Mapped[str] = mapped_column(
        DateTime(timezone=True), server_default=sql_func.now(), nullable=False
    )
    responded_at: Mapped[str | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )


# ---------------------------------------------------------------------
# Messaging
# ---------------------------------------------------------------------
class MessageThreads(Base):
    __tablename__ = "message_threads"

    id: Mapped[str] = mapped_column(
        PG_UUID(as_uuid=False), primary_key=True,
        default=lambda: str(_uuid.uuid4())
    )
    student_id: Mapped[str] = mapped_column(
        PG_UUID(as_uuid=False),
        ForeignKey("students.id", ondelete="CASCADE"),
        nullable=False,
    )
    lecturer_id: Mapped[str] = mapped_column(
        PG_UUID(as_uuid=False),
        ForeignKey("lecturers.id", ondelete="CASCADE"),
        nullable=False,
    )
    course_id: Mapped[str | None] = mapped_column(
        PG_UUID(as_uuid=False),
        ForeignKey("courses.id", ondelete="SET NULL"),
        nullable=True,
    )
    subject: Mapped[str | None] = mapped_column(String(200), nullable=True)
    is_muted: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    is_flagged: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    last_message_at: Mapped[str | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    created_at: Mapped[str] = mapped_column(
        DateTime(timezone=True), server_default=sql_func.now(), nullable=False
    )


class Messages(Base):
    __tablename__ = "messages"

    id: Mapped[str] = mapped_column(
        PG_UUID(as_uuid=False), primary_key=True,
        default=lambda: str(_uuid.uuid4())
    )
    thread_id: Mapped[str] = mapped_column(
        PG_UUID(as_uuid=False),
        ForeignKey("message_threads.id", ondelete="CASCADE"),
        nullable=False,
    )
    sender_id: Mapped[str] = mapped_column(
        PG_UUID(as_uuid=False),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
    )
    body_ciphertext: Mapped[bytes] = mapped_column(
        LargeBinary, nullable=False
    )
    body_preview: Mapped[str | None] = mapped_column(Text, nullable=True)
    attachment_key: Mapped[str | None] = mapped_column(String(500), nullable=True)
    attachment_name: Mapped[str | None] = mapped_column(String(300), nullable=True)
    attachment_mime: Mapped[str | None] = mapped_column(String(100), nullable=True)
    attachment_size: Mapped[int | None] = mapped_column(Integer, nullable=True)
    read_at: Mapped[str | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    created_at: Mapped[str] = mapped_column(
        DateTime(timezone=True), server_default=sql_func.now(), nullable=False
    )


# ---------------------------------------------------------------------
# Attendance
# ---------------------------------------------------------------------
class AttendanceSessions(Base):
    __tablename__ = "attendance_sessions"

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
        ForeignKey("lecturers.id", ondelete="RESTRICT"),
        nullable=False,
    )
    session_date: Mapped[str] = mapped_column(
        String(20), nullable=False
    )  # YYYY-MM-DD
    starts_at: Mapped[str | None] = mapped_column(
        String(20), nullable=True
    )  # HH:MM
    ends_at: Mapped[str | None] = mapped_column(
        String(20), nullable=True
    )
    venue: Mapped[str | None] = mapped_column(String(200), nullable=True)
    topic: Mapped[str | None] = mapped_column(Text, nullable=True)
    method: Mapped[str] = mapped_column(
        String(20), nullable=False
    )  # 'qr' | 'manual' | 'mixed'
    status: Mapped[str] = mapped_column(
        String(20), nullable=False
    )  # 'open' | 'closed'
    geofence_id: Mapped[str | None] = mapped_column(
        PG_UUID(as_uuid=False),
        ForeignKey("geofences.id", ondelete="SET NULL"),
        nullable=True,
    )
    threshold_pct: Mapped[int] = mapped_column(
        Integer, nullable=False
    )  # 0..100
    checkin_closes_at: Mapped[str | None] = mapped_column(
        String(30), nullable=True
    )
    opened_at: Mapped[str] = mapped_column(
        DateTime(timezone=True), server_default=sql_func.now(), nullable=False
    )
    closed_at: Mapped[str | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    created_at: Mapped[str] = mapped_column(
        DateTime(timezone=True), server_default=sql_func.now(), nullable=False
    )


class AttendanceCodes(Base):
    __tablename__ = "attendance_codes"

    id: Mapped[str] = mapped_column(
        PG_UUID(as_uuid=False), primary_key=True,
        default=lambda: str(_uuid.uuid4())
    )
    session_id: Mapped[str] = mapped_column(
        PG_UUID(as_uuid=False),
        ForeignKey("attendance_sessions.id", ondelete="CASCADE"),
        nullable=False,
    )
    code_hash: Mapped[str] = mapped_column(String(128), nullable=False)
    expires_at: Mapped[str] = mapped_column(
        DateTime(timezone=True), nullable=False
    )
    created_at: Mapped[str] = mapped_column(
        DateTime(timezone=True), server_default=sql_func.now(), nullable=False
    )


class AttendanceRecords(Base):
    __tablename__ = "attendance_records"

    id: Mapped[str] = mapped_column(
        PG_UUID(as_uuid=False), primary_key=True,
        default=lambda: str(_uuid.uuid4())
    )
    session_id: Mapped[str] = mapped_column(
        PG_UUID(as_uuid=False),
        ForeignKey("attendance_sessions.id", ondelete="CASCADE"),
        nullable=False,
    )
    student_id: Mapped[str] = mapped_column(
        PG_UUID(as_uuid=False),
        ForeignKey("students.id", ondelete="CASCADE"),
        nullable=False,
    )
    status: Mapped[str] = mapped_column(
        String(20), nullable=False
    )  # 'present' | 'absent' | 'late' | 'excused'
    method: Mapped[str] = mapped_column(
        String(20), nullable=False
    )  # 'self' | 'manual' | 'bulk' | 'import'
    marked_by: Mapped[str | None] = mapped_column(
        PG_UUID(as_uuid=False),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    checked_in_at: Mapped[str | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    device_id: Mapped[str | None] = mapped_column(String(100), nullable=True)
    geofence_ok: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    location_label: Mapped[str | None] = mapped_column(String(200), nullable=True)
    is_flagged: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    flag_reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    note: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[str] = mapped_column(
        DateTime(timezone=True), server_default=sql_func.now(), nullable=False
    )
    updated_at: Mapped[str] = mapped_column(
        DateTime(timezone=True), server_default=sql_func.now(),
        onupdate=sql_func.now(), nullable=False
    )


class AttendanceDisputes(Base):
    __tablename__ = "attendance_disputes"

    id: Mapped[str] = mapped_column(
        PG_UUID(as_uuid=False), primary_key=True,
        default=lambda: str(_uuid.uuid4())
    )
    attendance_record_id: Mapped[str] = mapped_column(
        PG_UUID(as_uuid=False),
        ForeignKey("attendance_records.id", ondelete="CASCADE"),
        nullable=False,
    )
    student_id: Mapped[str] = mapped_column(
        PG_UUID(as_uuid=False),
        ForeignKey("students.id", ondelete="CASCADE"),
        nullable=False,
    )
    reason: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[str] = mapped_column(
        String(20), nullable=False
    )  # 'open' | 'accepted' | 'rejected'
    resolved_by: Mapped[str | None] = mapped_column(
        PG_UUID(as_uuid=False),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    resolution_note: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[str] = mapped_column(
        DateTime(timezone=True), server_default=sql_func.now(), nullable=False
    )
    resolved_at: Mapped[str | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )


class AttendanceEdits(Base):
    __tablename__ = "attendance_edits"

    id: Mapped[str] = mapped_column(
        PG_UUID(as_uuid=False), primary_key=True,
        default=lambda: str(_uuid.uuid4())
    )
    session_id: Mapped[str] = mapped_column(
        PG_UUID(as_uuid=False),
        ForeignKey("attendance_sessions.id", ondelete="CASCADE"),
        nullable=False,
    )
    record_id: Mapped[str | None] = mapped_column(
        PG_UUID(as_uuid=False),
        ForeignKey("attendance_records.id", ondelete="SET NULL"),
        nullable=True,
    )
    edited_by: Mapped[str] = mapped_column(
        PG_UUID(as_uuid=False),
        ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=False,
    )
    old_status: Mapped[str | None] = mapped_column(String(20), nullable=True)
    new_status: Mapped[str] = mapped_column(String(20), nullable=False)
    reason: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[str] = mapped_column(
        DateTime(timezone=True), server_default=sql_func.now(), nullable=False
    )


# ---------------------------------------------------------------------
# Class follow-up
# ---------------------------------------------------------------------
class FollowUpPosts(Base):
    __tablename__ = "follow_up_posts"

    id: Mapped[str] = mapped_column(
        PG_UUID(as_uuid=False), primary_key=True,
        default=lambda: str(_uuid.uuid4())
    )
    session_id: Mapped[str | None] = mapped_column(
        PG_UUID(as_uuid=False),
        ForeignKey("attendance_sessions.id", ondelete="SET NULL"),
        nullable=True,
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
    title: Mapped[str] = mapped_column(String(300), nullable=False)
    key_points: Mapped[str | None] = mapped_column(Text, nullable=True)
    quiz: Mapped[str | None] = mapped_column(
        Text, nullable=True
    )  # JSON stored as TEXT; parsed later
    opens_at: Mapped[str] = mapped_column(
        DateTime(timezone=True), server_default=sql_func.now(), nullable=False
    )
    closes_at: Mapped[str | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    created_at: Mapped[str] = mapped_column(
        DateTime(timezone=True), server_default=sql_func.now(), nullable=False
    )


class FollowUpResponses(Base):
    __tablename__ = "follow_up_responses"

    id: Mapped[str] = mapped_column(
        PG_UUID(as_uuid=False), primary_key=True,
        default=lambda: str(_uuid.uuid4())
    )
    post_id: Mapped[str] = mapped_column(
        PG_UUID(as_uuid=False),
        ForeignKey("follow_up_posts.id", ondelete="CASCADE"),
        nullable=False,
    )
    student_id: Mapped[str] = mapped_column(
        PG_UUID(as_uuid=False),
        ForeignKey("students.id", ondelete="CASCADE"),
        nullable=False,
    )
    understanding: Mapped[int] = mapped_column(
        Integer, nullable=False
    )  # 1..5
    muddiest_point: Mapped[str | None] = mapped_column(Text, nullable=True)
    answers: Mapped[str | None] = mapped_column(Text, nullable=True)  # JSON
    created_at: Mapped[str] = mapped_column(
        DateTime(timezone=True), server_default=sql_func.now(), nullable=False
    )


class FollowUpQuestions(Base):
    __tablename__ = "follow_up_questions"

    id: Mapped[str] = mapped_column(
        PG_UUID(as_uuid=False), primary_key=True,
        default=lambda: str(_uuid.uuid4())
    )
    post_id: Mapped[str] = mapped_column(
        PG_UUID(as_uuid=False),
        ForeignKey("follow_up_posts.id", ondelete="CASCADE"),
        nullable=False,
    )
    student_id: Mapped[str | None] = mapped_column(
        PG_UUID(as_uuid=False),
        ForeignKey("students.id", ondelete="SET NULL"),
        nullable=True,
    )
    body: Mapped[str] = mapped_column(Text, nullable=False)
    is_anonymous: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    upvotes: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    created_at: Mapped[str] = mapped_column(
        DateTime(timezone=True), server_default=sql_func.now(), nullable=False
    )
