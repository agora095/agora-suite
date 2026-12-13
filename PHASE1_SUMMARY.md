# Agora — Phase 1 Summary: Foundation

> **Layout note:** this document predates the `architecture-remodel` monorepo move.
> `backend/` is now `backend/api/`, `agora-office/` is `frontend/office/`,
> `office-engine/` is `backend/office-engine/`, the portal `src/` is
> `frontend/web/` and `public/office-app/` is `frontend/web/public/office-app/`.
> The analysis and decisions are kept as the historical record.

## What's Built

### 1. Database Schema (PostgreSQL)
- 28 tables covering the entire e-learning domain
- Core tables: `users`, `roles`, `permissions`, `role_permissions`
- Academic structure: `departments`, `courses`, `course_registrations`, `course_lecturers`, `class_reps`
- Document hosting: `documents`, `document_versions`, `document_chunks` (with pgvector for RAG)
- Calendar: `events`, `timetable_entries`, `timetable_uploads`
- Geolocator: `geofences`, `lecturer_status`, `location_points`
- Messaging: `message_threads`, `messages`
- Attendance: `attendance_sessions`, `attendance_records`, `attendance_codes`, `attendance_disputes`
- Follow-up: `follow_up_posts`, `follow_up_responses`, `follow_up_questions`
- Notifications: `notification_preferences`, `notifications`
- AI study companion: `ai_chats`, `ai_messages`, `ai_usage`
- Lecturer office suite: `office_documents`, `office_document_versions`
- Auth: `refresh_tokens`, `audit_logs`

### 2. Authentication & RBAC
- Three separate login endpoints (`/auth/lecturer/login`, `/auth/student/login`, `/auth/admin/login`) with portal isolation
- Argon2id password hashing
- JWT access tokens (15 min) + refresh token families (30 days)
- Login rate limiting and audit logging
- Portal isolation: student tokens cannot call lecturer endpoints and vice versa
- `/me` endpoint with portal-typed dependencies

### 3. Seed Data
- 1 department (Computer Science)
- 3 courses: CSC 301, CSC 305, CSC 311
- 2 lecturers: Dr. Ada Obi (CSC 301), Dr. Bala Musa (CSC 305 + CSC 311)
- 40 students with matric numbers CSC/2023/001 through CSC/2023/040
- Course registrations (students × courses)
- 2 class reps appointed
- Sample documents with versions and text chunks
- Sample events and geofences

### 4. Configuration
- `.env` file with all settings
- Docker Compose setup for Postgres + Redis
- Environment variables: DATABASE_URL, JWT_SECRET, CORS_ORIGINS, APP_ENV, etc.

### 5. Project Structure
```
agora suite/
├─ backend/
│  ├─ app/
│  │  ├─ core/           config, db layer
│  │  ├─ models/         SQLAlchemy 2.0 models (all tables)
│  │  ├─ api/            deps.py (RBAC dependencies)
│  │  ├─ main.py         FastAPI app entry point
│  │  ├─ v1.py           v1 API router
│  │  └─ modules/        auth (complete), academics (stub), etc.
│  ├─ db/migrations/     canonical SQL (0001_init.sql)
│  ├─ pyproject.toml
│  └─ Dockerfile
├─ mobile/               Flutter client (planned for later phases)
├─ docs/                 architecture, ER diagram
├─ .env.example
└─ backend/docker-compose.yml
```

### 6. Quick Start (Docker)

```powershell
cd "C:\Users\Mike Edeimu\OneDrive\Belgeler\agora suite"
docker compose up --build -d
# Wait for DB to init, then:
docker compose exec api python -m app.db.migrate
docker compose exec api python -m app.seed
start http://localhost:8000/docs
```

Demo accounts (password for every seeded account: `AgoraDemo123!`):

| Portal  | Login ID          | Notes                    |
|---------|-------------------|--------------------------|
| Admin   | `admin`           | all admin endpoints      |
| Lecturer| `STF-CS-001`      | Dr. Ada Obi, CSC 301     |
| Lecturer| `STF-CS-002`      | Dr. Bala Musa, CSC 305   |
| Student | `CSC/2023/001`    | class rep for CSC 301    |
| Student | `CSC/2023/002`    | class rep for CSC 305    |

Login is portal-specific: a student account cannot authenticate through the lecturer
portal, and vice versa.

### 7. Architecture Summary

- **Backend**: FastAPI + SQLAlchemy 2 (async) + PostgreSQL/pgvector + Redis
- **Auth**: JWT + Argon2id + Redis-managed refresh token families
- **DB**: PostgreSQL with pgvector for document embeddings + full-text search
- **Design**: Modular, role-based, with clean separation of concerns
- **Deployment**: Docker first, scale out later

## ➡️ Next Steps: Agora Office

Phases 2-9 are planned for the modern office suite:

| Phase | Module |
|-------|--------|
| 2     | Documents editor (Writer alternative) |
| 3     | Sheets spreadsheet (Calc alternative) |
| 4     | Slides presentation (Impress alternative) |
| 5     | File management & interlinking |
| 6     | Integration with e-learning ecosystem |
| 7     | Performance & security hardening |
| 8     | Polish & accessibility |
| 9     | Final testing & export |

The office suite will share the same authentication, user model, and file storage as the e-learning portal, enabling features like:
- Student attendance data from Agora e-learning → exported to Sheets
- Lecturer notes from Documents → linked to course materials
- Dashboard integration across both platforms

The full codebase is at `C:\Users\Mike Edeimu\OneDrive\Belgeler\agora suite` - feel free to ask about any specific phase or feature!