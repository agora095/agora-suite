"""Agora demo data.

Schema changes belong to Alembic. This script only adds sample records so every
screen can be demonstrated after a fresh install:

  1 department-oriented academic structure, 3 courses, 2 lecturers,
  40 students, registrations, 2 class reps, an admin, sample documents and
  events.

It is safe to run repeatedly: if any users exist, the seed exits without
changing the database. All demo passwords are ``AgoraDemo123!`` and are hashed
with Argon2id at runtime.

Run:
  cd backend/api
  alembic upgrade head
  python -m app.seed
"""
from __future__ import annotations

import asyncio
from datetime import UTC, datetime, timedelta

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import session_scope
from app.core.security import hash_password
from app.models import (
    ClassReps,
    CourseLecturers,
    CourseRegistrations,
    Courses,
    Departments,
    DocumentChunks,
    Documents,
    DocumentVersions,
    Events,
    Geofences,
    Lecturers,
    LecturerStatus,
    Roles,
    Students,
    Users,
)

DEMO_PASSWORD = "AgoraDemo123!"
SESSION = "2025/2026"
LEVELS = (100, 200, 300, 400, 500)


async def _role_ids(db: AsyncSession) -> dict[str, int]:
    roles = (await db.scalars(select(Roles))).all()
    ids = {role.name: role.id for role in roles}
    missing = {"admin", "lecturer", "student"} - ids.keys()
    if missing:
        raise RuntimeError(
            "RBAC roles are missing. Run `alembic upgrade head` before seeding."
        )
    return ids


async def seed() -> None:
    async with session_scope() as db:
        existing = await db.scalar(select(func.count()).select_from(Users))
        if existing:
            print("Database already contains users; demo seed skipped.")
            return

        roles = await _role_ids(db)
        password_hash = hash_password(DEMO_PASSWORD)

        # -----------------------------------------------------------------
        # Departments
        # -----------------------------------------------------------------
        dept_cs = Departments(name="Computer Science", code="CSC", faculty="Science")
        dept_ee = Departments(name="Electrical Engineering", code="EE", faculty="Engineering")
        dept_mt = Departments(name="Mathematics", code="MT", faculty="Science")
        db.add_all([dept_cs, dept_ee, dept_mt])
        await db.flush()

        # -----------------------------------------------------------------
        # People
        # -----------------------------------------------------------------
        admin_user = Users(
            role_id=roles["admin"],
            account_type="admin",
            login_id="admin",
            full_name="System Administrator",
            email="admin@agora.edu",
            password_hash=password_hash,
        )
        lec1_user = Users(
            role_id=roles["lecturer"],
            account_type="lecturer",
            login_id="STF-CS-001",
            full_name="Dr. Ada Obi",
            email="adobi@unilag.edu.ng",
            password_hash=password_hash,
        )
        lec2_user = Users(
            role_id=roles["lecturer"],
            account_type="lecturer",
            login_id="STF-CS-002",
            full_name="Dr. Bala Musa",
            email="bala@unilag.edu.ng",
            password_hash=password_hash,
        )
        db.add_all([admin_user, lec1_user, lec2_user])
        await db.flush()

        lec1 = Lecturers(
            user_id=lec1_user.id,
            staff_id="STF-CS-001",
            department_id=dept_cs.id,
            title="Senior Lecturer",
        )
        lec2 = Lecturers(
            user_id=lec2_user.id,
            staff_id="STF-CS-002",
            department_id=dept_cs.id,
            title="Lecturer",
        )
        db.add_all([lec1, lec2])
        await db.flush()

        students: list[Students] = []
        account_types = ["undergraduate"] * 15 + ["postgraduate"] * 15 + ["phd"] * 10
        for i in range(1, 41):
            matric_no = f"CSC/2023/{i:03d}"
            user = Users(
                role_id=roles["student"],
                account_type=account_types[i - 1],
                login_id=matric_no,
                full_name=f"Student {matric_no}",
                email=f"student{matric_no.replace('/', '-')}@unilag.edu.ng",
                password_hash=password_hash,
            )
            db.add(user)
            await db.flush()
            student = Students(
                user_id=user.id,
                matric_no=matric_no,
                department_id=dept_cs.id,
                level=LEVELS[i % len(LEVELS)],
                admission_year=2023,
            )
            db.add(student)
            students.append(student)
        await db.flush()

        # -----------------------------------------------------------------
        # Courses and teaching assignments
        # -----------------------------------------------------------------
        courses = [
            Courses(
                code="CSC 301",
                title="Introduction to Software Engineering",
                department_id=dept_cs.id,
                level=300,
                units=3,
                semester="first",
                session=SESSION,
                is_active=True,
            ),
            Courses(
                code="CSC 305",
                title="Database Systems",
                department_id=dept_cs.id,
                level=300,
                units=3,
                semester="second",
                session=SESSION,
                is_active=True,
            ),
            Courses(
                code="CSC 311",
                title="Computer Networks",
                department_id=dept_cs.id,
                level=300,
                units=3,
                semester="first",
                session=SESSION,
                is_active=True,
            ),
        ]
        db.add_all(courses)
        await db.flush()

        db.add_all(
            [
                CourseLecturers(
                    course_id=courses[0].id,
                    lecturer_id=lec1.id,
                    session=SESSION,
                    semester="first",
                    is_primary=True,
                ),
                CourseLecturers(
                    course_id=courses[1].id,
                    lecturer_id=lec1.id,
                    session=SESSION,
                    semester="second",
                ),
                CourseLecturers(
                    course_id=courses[1].id,
                    lecturer_id=lec2.id,
                    session=SESSION,
                    semester="second",
                ),
                CourseLecturers(
                    course_id=courses[2].id,
                    lecturer_id=lec2.id,
                    session=SESSION,
                    semester="first",
                    is_primary=True,
                ),
            ]
        )

        for index, student in enumerate(students):
            course_count = 1 if index % 3 == 0 else 2
            for offset in range(course_count):
                course = courses[(index + offset) % len(courses)]
                db.add(
                    CourseRegistrations(
                        student_id=student.id,
                        course_id=course.id,
                        session=SESSION,
                        semester=course.semester,
                        status="registered",
                    )
                )

        db.add_all(
            [
                ClassReps(
                    student_id=students[0].id,
                    course_id=courses[0].id,
                    session=SESSION,
                    semester="first",
                    appointed_by=admin_user.id,
                ),
                ClassReps(
                    student_id=students[4].id,
                    course_id=courses[1].id,
                    session=SESSION,
                    semester="second",
                    appointed_by=admin_user.id,
                ),
            ]
        )

        # -----------------------------------------------------------------
        # Classroom demo data
        # -----------------------------------------------------------------
        hall_101 = Geofences(
            name="Hall 101",
            kind="hall",
            campus="Main Campus",
            center_lat=6.5244,
            center_lng=3.3792,
            radius_m=50,
            is_active=True,
        )
        department_office = Geofences(
            name="Department Office",
            kind="office",
            campus="Main Campus",
            center_lat=6.5250,
            center_lng=3.3800,
            radius_m=30,
            is_active=True,
        )
        db.add_all([hall_101, department_office])
        await db.flush()

        db.add_all(
            [
                LecturerStatus(
                    lecturer_id=lec1.id,
                    status="away",
                    source="manual",
                    geofence_id=department_office.id,
                    coarse_label="Department Office",
                ),
                LecturerStatus(
                    lecturer_id=lec2.id,
                    status="away",
                    source="manual",
                    coarse_label="Off campus",
                ),
            ]
        )

        now = datetime.now(UTC)
        db.add_all(
            [
                Events(
                    course_id=courses[0].id,
                    created_by=lec1_user.id,
                    title="CSC 301 Lecture",
                    event_type="class",
                    starts_at=now + timedelta(days=1, hours=9),
                    ends_at=now + timedelta(days=1, hours=11),
                    venue="Hall 101",
                    visibility="course",
                ),
                Events(
                    course_id=courses[2].id,
                    created_by=lec2_user.id,
                    title="CSC 311 Tutorial",
                    event_type="test",
                    starts_at=now + timedelta(days=2, hours=14),
                    ends_at=now + timedelta(days=2, hours=15),
                    venue="Room 202",
                    visibility="course",
                ),
            ]
        )

        # -----------------------------------------------------------------
        # Library: notes, versions and search chunks
        # -----------------------------------------------------------------
        for course in courses:
            for week in (1, 3, 5):
                document = Documents(
                    course_id=course.id,
                    uploaded_by=lec1.id,
                    title=f"{course.title} - Week {week} Notes",
                    description=f"Lecture notes for week {week}",
                    doc_type="notes",
                    week=week,
                    visibility="all",
                    status="published",
                )
                db.add(document)
                await db.flush()

                version = DocumentVersions(
                    document_id=document.id,
                    version_no=1,
                    storage_key=f"agora_docs/{course.code.replace(' ', '')}_week{week}.pdf",
                    file_name=f"{course.code.replace(' ', '')}_Week{week}_Notes.pdf",
                    mime_type="application/pdf",
                    size_bytes=250_000,
                    uploaded_by=lec1_user.id,
                )
                db.add(version)
                await db.flush()
                document.current_version_id = version.id

                db.add(
                    DocumentChunks(
                        document_id=document.id,
                        version_id=version.id,
                        chunk_index=0,
                        content=(
                            f"Week {week} introduction to {course.title}. "
                            "Key concepts include requirements, design and testing."
                        ),
                        page=1,
                        embedding=[0.0] * 1536,
                    )
                )

        await db.flush()

    print("Seed complete. Demo accounts (password: AgoraDemo123!):")
    print("  Admin:     admin")
    print("  Lecturer:  STF-CS-001  (Dr. Ada Obi)")
    print("  Lecturer:  STF-CS-002  (Dr. Bala Musa)")
    print("  Student:   CSC/2023/001  (class rep for CSC 301)")
    print("  Student:   CSC/2023/005  (class rep for CSC 305)")


if __name__ == "__main__":
    asyncio.run(seed())
