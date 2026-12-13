"""Canonical model registry.

Importing this package registers every table with ``Base.metadata``. Feature
modules should import the specific class they need from its domain module
(for example ``app.models.office.OfficeDocuments``); this package exists for
Alembic and application assembly.
"""
from app.models.academics import (
    ClassReps,
    CourseLecturers,
    CourseRegistrations,
    Courses,
    Departments,
    Events,
    Lecturers,
    Students,
    TimetableEntries,
    TimetableUploads,
)
from app.models.ai import AiChats, AiMessages, AiUsage
from app.models.audit import AuditLogs
from app.models.classroom import (
    AttendanceCodes,
    AttendanceDisputes,
    AttendanceEdits,
    AttendanceRecords,
    AttendanceSessions,
    FollowUpPosts,
    FollowUpQuestions,
    FollowUpResponses,
    Geofences,
    LecturerStatus,
    LocationPoints,
    MeetingRequests,
    Messages,
    MessageThreads,
)
from app.models.identity import (
    PermissionCode,
    Permissions,
    RefreshTokens,
    RoleName,
    RolePermissions,
    Roles,
    Users,
    get_portal_from_role,
)
from app.models.library import DocumentChunks, Documents, DocumentVersions
from app.models.notifications import NotificationPreferences, Notifications
from app.models.office import OfficeDocuments, OfficeDocumentVersions

__all__ = [
    "AiChats",
    "AiMessages",
    "AiUsage",
    "AttendanceCodes",
    "AttendanceDisputes",
    "AttendanceEdits",
    "AttendanceRecords",
    "AttendanceSessions",
    "AuditLogs",
    "ClassReps",
    "CourseLecturers",
    "CourseRegistrations",
    "Courses",
    "Departments",
    "DocumentChunks",
    "DocumentVersions",
    "Documents",
    "Events",
    "FollowUpPosts",
    "FollowUpQuestions",
    "FollowUpResponses",
    "Geofences",
    "LecturerStatus",
    "Lecturers",
    "LocationPoints",
    "MeetingRequests",
    "MessageThreads",
    "Messages",
    "NotificationPreferences",
    "Notifications",
    "OfficeDocumentVersions",
    "OfficeDocuments",
    "PermissionCode",
    "Permissions",
    "RefreshTokens",
    "RoleName",
    "RolePermissions",
    "Roles",
    "Students",
    "TimetableEntries",
    "TimetableUploads",
    "Users",
    "get_portal_from_role",
]
