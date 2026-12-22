# Agora

Agora is an academic platform: a school portal, an Office suite, a FastAPI
backend and a Flutter mobile shell. It is built as a modular monolith from one
repository, following `docs/Agora_Technical_Architecture_Blueprint_Python_Edition.pdf`.

**Monorepo, independently deployable surfaces.** The Next.js portal lives in
`frontend/web`, the React Office editor in `frontend/office`, the FastAPI backend in
`backend/api`, the conversion service in `backend/office-engine` and the mobile
shell in `mobile`. The portal serves the Office build from
`frontend/web/public/office-app`.

Start with [ARCHITECTURE.md](ARCHITECTURE.md) for the module, layer and adapter
contracts.

| Area | Status |
|---|---|
| Auth, RBAC, PostgreSQL schema, seed data | built |
| Office editor (Documents, Sheets, Slides) + engine | built |
| Portal (dashboards, attendance, Office embed) | shipped |
| Academics, admin, attendance, messaging, notifications, AI API modules | planned; manifests registered |
| Flutter mobile shell | planned |

---

## What works today

- **PostgreSQL schema** for the entire product (40 tables), with pgvector,
  full-text search indexes, triggers and constraints. Alembic is the schema
  authority.
- **FastAPI backend** with:
  - Separate student / lecturer / admin login portals (one JWT service, portal enforced).
  - Argon2id password hashing, 15-minute access tokens, rotating opaque refresh tokens
    with reuse detection and family revocation.
  - RBAC resolved from `roles` / `permissions` / `role_permissions`, enforced in
    dependencies at the API layer (not just the UI).
  - Login rate limiting, audit logging, request IDs, security headers.
  - Layered `auth` and `office` modules: schemas → router → service → repository → model.
  - Office workspace endpoints for whole-workspace and per-file access.
  - Health endpoints reporting active modules and registered adapters.
- **Seed script**: 3 departments, 3 courses, 2 lecturers, 40 students,
  registrations, 2 class reps, 1 admin, sample documents, versions and chunks.
  Every screen is demoable, and the seed is safe to rerun.
- **Contract tests**: route mounting, Office workspace shapes, security
  primitives and Alembic-versus-model schema agreement. They do not need Docker
  or PostgreSQL.
- **Office editor** (`frontend/office/`): Documents, Sheets (custom formula engine),
  Slides (presenter mode), each a code-split module behind the module gateway.
  Phone layouts use compact topbars/menus, swipeable toolbars, full-width document
  pages, a horizontal sheet grid and a bottom-sheet slide inspector.
  Local storage or the API repository, selected by adaptation.
- **Office engine** (`backend/office-engine/`): stateless FastAPI conversion
  service with native XLSX/PPTX and capability-gated ODF/PDF conversion.
- **Mobile** (`mobile/`): placeholder for the Flutter student/lecturer
  shell; the target feature-module layout is documented in
  `mobile/README.md`.

## Stack choice (short)

**Backend:** FastAPI + SQLAlchemy 2 (async) + PostgreSQL/pgvector + Alembic +
Redis. Python was chosen over NestJS for a one-developer build because the
AI/RAG/OCR ecosystem (embeddings, PDF extraction, DeepSeek client) is richer,
the code volume is lower, and async performance is ample for 15k–100k users.
Everything is stateless; jobs and rotating codes move to Redis.

**Portal:** Next.js App Router with TypeScript, built into `frontend/.next`.
The Vercel project root is `frontend/`.

**Office:** React + Vite, with Documents, Sheets and Slides split into lazy
chunks. Import/export runs through native OOXML handlers or the conversion
engine depending on capability.

**Client:** **Flutter**. One Dart codebase ships native Android, iOS (later), and
desktop; it performs well on low-end Android hardware, supports SQLite-backed
offline caching (`drift` in later phases), and compiles to a small download.
Student and lecturer are separate entry points sharing models and the API
client.

**Assumptions (one line each):**
- "Session" means academic session (e.g. `2025/2026`); semester is `first` / `second`.
- Class rep is a per-course appointment (`class_reps`), not a global role.
- DeepSeek has no embeddings endpoint; the AI wrapper keeps embeddings
  provider-agnostic (default: local `bge-m3` / configurable), LLM calls go to
  DeepSeek.
- Admin web app is scheduled for Phase 2 alongside documents; Phase 1 ships the
  admin API and schema so it is not blocked.
- Demo file storage is local-disk in dev; S3/R2 in deployment.

---

## Quick start (Windows PowerShell)

Requires Node.js 20+ and Python 3.11+.

```powershell
cd "C:\Users\Mike Edeimu\OneDrive\Belgeler\agora suite"
Copy-Item .env.example .env

# 1. Frontend: portal + Office editor
cd frontend
npm install
npm run dev                    # http://localhost:3000
npm run office:dev             # http://localhost:5173

# 2. API
cd ../backend/api
pip install -e ".[dev]"
alembic upgrade head
python -m app.seed
uvicorn app.main:app --reload  # http://localhost:8000/docs

# 3. Conversion engine (optional)
cd ../office-engine
pip install -r requirements.txt
python -m uvicorn app:app --port 8100
```

The API `Dockerfile`, `backend/office-engine/Dockerfile` and
`backend/docker-compose.yml` are the deployment inputs. Compose starts PostgreSQL, runs
`alembic upgrade head`, seeds demo data and launches the API and engine.

```powershell
docker compose -f backend/docker-compose.yml up --build
```

Demo accounts (password for every seeded account: `AgoraDemo123!`):

| Portal | Login ID | Notes |
|---|---|---|
| Admin | `admin` | all admin endpoints |
| Lecturer | `STF-CS-001` | Dr. Ada Obi, CSC 301 + CSC 305 |
| Lecturer | `STF-CS-002` | Dr. Bala Musa, CSC 311 |
| Student | `CSC/2023/001` | class rep for CSC 301 |
| Student | `CSC/2023/005` | class rep for CSC 305 |

Login is portal-specific: a student account cannot authenticate through the
lecturer portal, and vice versa.

### Run the backend without Docker

Requires PostgreSQL 16 with the `vector` extension.

```powershell
cd backend/api
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -e ".[dev]"
Copy-Item ..\..\.env.example .env      # edit DATABASE_URL
alembic upgrade head
python -m app.seed
uvicorn app.main:app --reload
```

### Migrations

Alembic owns every schema change. The baseline revision embeds the full
PostgreSQL DDL because extensions, generated columns, HNSW/trigram indexes and
triggers do not autogenerate faithfully. Do not edit an applied revision; add a
new one.

```powershell
cd backend/api
alembic revision --autogenerate -m "describe the change"
alembic upgrade head
alembic upgrade head --sql        # review offline SQL
alembic downgrade -1
```

### Tests

```powershell
# API
cd backend/api
python -m pytest -q
python -m ruff check .

# Conversion engine
cd ../office-engine
python -m pytest -q
```

API tests check route mounting, planned-module isolation, the Office workspace
contract, password/token primitives and agreement between the Alembic baseline
and SQLAlchemy metadata. They do not need Docker or PostgreSQL.

### Agora Office UI + engine

```powershell
cd frontend
npm run office:dev            # http://localhost:5173
npm run office:build
npm run office:sync           # refresh web/public/office-app
```

Native XLSX/PPTX import-export works without an office binary. Document
conversion needs Apache OpenOffice or LibreOffice installed. See
`docs/openoffice-assessment.md` for why the engine is used instead of porting
the C++/UNO suite.

Live attendance / locator regression checks (host + guest browsers, GPS fallback, QR auto-join):

```powershell
node frontend/web/scripts/playtest-locator.cjs
```

Browser parity checks (Edge plus `playwright-core`):

```powershell
cd frontend/office
node playtest.cjs
node playtest-advanced.cjs
node playtest-engine.cjs
```

### Mobile app (planned)

`mobile/` currently contains only the placeholder `lib/` tree. The target
Flutter module layout, gateway and API contract are documented in
`mobile/README.md`; `flutter create .` will generate the platform folders
when implementation starts.

---

## Repository layout

```
agora suite/
├─ frontend/
│  ├─ package.json                 npm workspaces and frontend scripts
│  ├─ package-lock.json
│  ├─ vercel.json                  Vercel config (root directory = frontend)
│  ├─ web/                         Next.js portal
│  │  ├─ app/                     thin route wrappers
│  │  ├─ core/gateway/            portal module + adapter gateway
│  │  ├─ modules/<feature>/       portal feature modules
│  │  ├─ components/              shared UI and layout
│  │  ├─ lib/                     shared state, seed, types
│  │  └─ public/office-app/       built Office app served by the portal
│  ├─ office/                      React Office editor
│  │  ├─ src/App.tsx              shell; resolves home/editor from the registry
│  │  ├─ src/core/gateway/        registry, adapter gateway, defaults
│  │  ├─ src/modules/             dashboard, documents, sheets, slides
│  │  ├─ src/lib/                 engine client, formulas, storage, fonts
│  │  └─ playtest*.cjs            browser checks
│  └─ scripts/sync-office.mjs      copy the Office build into the portal
├─ backend/
│  ├─ api/                         FastAPI modular monolith
│  │  ├─ app/
│  │  │  ├─ core/                 config, database, security, gateway, logging
│  │  │  ├─ models/               SQLAlchemy models by domain
│  │  │  ├─ modules/<id>/         manifest, router, schemas, service, repository
│  │  │  ├─ api/v1.py             gateway-mounted v1 router
│  │  │  ├─ seed.py
│  │  │  └─ main.py               app assembly only
│  │  ├─ alembic/                 migrations (baseline embeds the DDL)
│  │  ├─ alembic.ini
│  │  └─ tests/                   API, schema and security contracts
│  ├─ office-engine/               FastAPI + headless OpenOffice/LibreOffice
│  └─ docker-compose.yml
├─ mobile/                         Flutter shell placeholder
├─ docs/                           parity, portal, engine and scaling docs
├─ .github/workflows/ci.yml
├─ ARCHITECTURE.md
└─ .env.example
```

## Module contract

The full contract, layers and recipes are in [ARCHITECTURE.md](ARCHITECTURE.md).
In short:

- Portal features are `frontend/web/modules/<id>/module.ts` manifests.
  `frontend/web/lib/nav.ts` projects the registry into role-based navigation.
- Office features are `frontend/office/src/modules/<id>/module.ts` manifests. The
  shell resolves the home screen and editor from `moduleGateway`; editors stay
  code-split.
- API features are `backend/api/app/modules/<id>/module.py` manifests. Routers
  define no prefix, the manifest owns it, and `app/api/v1.py` mounts the active
  modules.
- API modules grow in layers: `schemas → router → service → repository → model`.
  Business logic is not duplicated in routers.
- External capabilities are adapters: `repository`, `engine`, `api`, `storage`
  in Office; `database`, `ai`, `office-engine`, `storage` in the API. Highest
  priority wins, and each module declares the adapters it requires.
- Adding a feature is one folder plus one registration line. Planned modules
  register their contract but mount nothing until their status changes.

## Security notes (NDPA)

- Consent is recorded for location sharing; location is stored at
  building/geofence granularity only, with `expires_at` auto-expiry.
- Passwords are Argon2id. Refresh tokens are stored only as SHA-256 hashes and
  rotate on use, with reuse detection and family revocation.
- Audit log records actor, action, entity, IP, user agent and metadata for
  privileged actions.
- Student PII is never sent to the AI provider; prompts use opaque
  course/document IDs.
- Delete requests cascade personal rows and anonymise audit references.

See [ARCHITECTURE.md](ARCHITECTURE.md),
`docs/scalability-and-upgrade-path.md` and
`docs/agora-office-ms-office-roadmap.md`.
