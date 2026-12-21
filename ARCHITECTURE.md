# Agora architecture

Agora is a **modular monolith** delivered from one repository. Every product
surface owns its feature modules behind gateways, and every external capability
(database, AI, storage, conversion engine) is an adapter. The monorepo keeps the
surfaces independently deployable without turning the initial build into
microservices.

This layout follows `docs/Agora_Technical_Architecture_Blueprint_Python_Edition.pdf`:
Python 3.11+, FastAPI, Pydantic v2, SQLAlchemy 2, Alembic, PostgreSQL, Next.js
App Router and TypeScript.

| Deployable | Folder | Responsibility |
|---|---|---|
| Portal | `frontend/web/` | role-based academic portal, attendance, Office embed |
| Office editor | `frontend/office/` | documents, spreadsheets, presentations |
| API | `backend/api/` | FastAPI modular monolith: auth, Office, planned domain modules |
| Conversion engine | `backend/office-engine/` | stateless OOXML/ODF/PDF conversion service |
| Mobile shell | `mobile/` | Flutter student/lecturer app (planned) |

The portal serves the built Office app from `frontend/web/public/office-app` and
talks to the API over HTTP. Each deployable can be released, scaled or replaced
on its own schedule.

---

## Repository layout

```
agora suite/
├─ frontend/
│  ├─ package.json               npm workspaces and frontend scripts
│  ├─ package-lock.json
│  ├─ vercel.json                portal deployment configuration
│  ├─ web/                       Next.js portal (App Router, TypeScript)
│  │  ├─ app/                    thin route wrappers and layouts
│  │  ├─ core/gateway/           portal module + adapter gateway
│  │  ├─ modules/<feature>/      portal feature modules
│  │  ├─ components/             shared UI and layout
│  │  ├─ lib/                    shared state, seed, types
│  │  └─ public/office-app/      tracked Office build served by the portal
│  ├─ office/                    React + Vite Office editor
│  │  ├─ src/App.tsx             shell; resolves home/editor from the registry
│  │  ├─ src/core/gateway/       registry, adapter gateway, defaults
│  │  ├─ src/modules/            dashboard, documents, sheets, slides
│  │  ├─ src/lib/                engine client, formulas, storage, fonts, repository
│  │  └─ playtest*.cjs           browser parity checks
│  └─ scripts/sync-office.mjs    rebuild helper for the embedded Office copy
├─ backend/
│  ├─ api/                       FastAPI modular monolith
│  │  ├─ app/
│  │  │  ├─ main.py              assembly: settings, middleware, health
│  │  │  ├─ api/v1.py            gateway-mounted v1 router
│  │  │  ├─ core/                config, database, security, gateway, logging
│  │  │  ├─ models/              SQLAlchemy models by domain
│  │  │  ├─ modules/             auth, office, and planned domain modules
│  │  │  └─ seed.py              idempotent demo data
│  │  ├─ alembic/                migration environment and revisions
│  │  ├─ alembic.ini
│  │  ├─ tests/                  API, schema and security contracts
│  │  └─ pyproject.toml
│  ├─ office-engine/             FastAPI + headless OpenOffice/LibreOffice
│  └─ docker-compose.yml         local PostgreSQL, API and engine
├─ mobile/                       Flutter shell placeholder
├─ docs/                         portal, Office parity, engine and scaling docs
├─ .github/workflows/ci.yml
├─ ARCHITECTURE.md
└─ .env.example
```

---

## The module contract

Every feature — in the portal, the Office app, the API and later mobile — has
the same shape:

```ts
// TypeScript
{
  id: string
  name: string
  description: string
  version: string
  status: 'active' | 'beta' | 'planned'
  order?: number
  home?: LazyExoticComponent<ComponentType<DashboardProps>>
  editor?: LazyExoticComponent<EditorComponent>
  fileKind?: 'doc' | 'sheet' | 'slides'
  provides?: string[]
  requires?: AdapterKind[]
}
```

```python
# Python
ModuleManifest(
    id="office",
    name="Office",
    description="...",
    version="1.0.0",
    router=router,
    prefix="/office",
    tags=("Office",),
    status="active",
    provides=("office.files", "office.engine"),
    requires=("database", "office-engine"),
)
```

Rules:

1. A module is usable only after it registers with the gateway.
2. The shell imports the **manifest**, never another feature's internals.
3. Prefixes and mount points belong to the manifest, not to `main.py`.
4. `status="planned"` registers the contract but mounts nothing. A release can
   turn the router on without touching the app assembly.
5. A module declares the adapter kinds it needs; deployments can satisfy them
   differently.
6. Data access stays inside the owning module. Another module calls its service
   or repository, not its tables directly.

---

## Portal (`frontend/web/`)

The portal is a Next.js App Router application. Route files under `frontend/web/app/`
are thin wrappers; each product area lives in `frontend/web/modules/<feature>/` with
its own components, logic and manifest.

- Module registry: `frontend/web/core/gateway/`
- Navigation projection: `frontend/web/lib/nav.ts`
- Shared UI: `frontend/web/components/ui`, `frontend/web/components/layout`
- Shared state and types: `frontend/web/lib`
- Office embed: `frontend/web/modules/office/` and `frontend/web/public/office-app/`

Register a portal module in `frontend/web/modules/index.ts`; navigation and page
titles update from the registry. `NEXT_PUBLIC_AGORA_MODULES` limits a deployment
to a subset. Full detail: [docs/portal-architecture.md](docs/portal-architecture.md).

The portal builds into `frontend/.next` through
`distDir: "../.next"`, so Vercel detects the output when its project root is
`frontend/`.

---

## Office editor (`frontend/office/`)

The React shell (`src/App.tsx`) resolves the home screen and the editor from
`moduleGateway`. Editors stay code-split: Dashboard, DocEditor, SheetEditor and
SlidesEditor are separate chunks loaded on demand.

### Modules

| Module | File kind | Owns | Chunk |
|---|---|---|---|
| `dashboard` | — | home screen, create/import/search, engine status | `Dashboard.js` |
| `documents` | `doc` | rich-text editor, page setup, DOCX/ODT/PDF export | `DocEditor.js` |
| `sheets` | `sheet` | workbook UI, formula engine, CSV/XLSX/ODS | `SheetEditor.js` |
| `slides` | `slides` | deck editor, themes, presenter mode, PPTX | `SlidesEditor.js` |

Registration lives in `frontend/office/src/modules/index.ts`; manifests live in
`frontend/office/src/modules/<id>/module.ts`. `VITE_OFFICE_MODULES=a,b` restricts a build to an
allow-list.

### Adapters

| Kind | Default | Used for |
|---|---|---|
| `repository` | `local-repository`; `api-repository` when `VITE_API_URL` is set | file load/save |
| `engine` | `http-engine` | import/export and conversion through `office-engine` |
| `api` | `fastapi` or `local` | base URL and mode |
| `storage` | `browser-storage` | browser persistence |

Resolution is highest `priority` first, then registration order. Features call
`adapterGateway.require<EngineAdapter>('engine')`; no feature imports
`lib/engine.ts` directly. A new vendor is a registration in
`frontend/office/src/core/gateway/defaults.ts`, not a feature rewrite.

### Adding an Office module

1. Create `frontend/office/src/modules/<id>/module.ts` with `defineModule({...})`.
2. Put components under `frontend/office/src/modules/<id>/components/`.
3. Register the manifest in `frontend/office/src/modules/index.ts`.
4. If it introduces a file kind, add it to `FileKind` and the dashboard filters.

No shell edit is required: the dashboard quick cards come from
`moduleGateway.creators()`.

---

## API (`backend/api/`)

The API is a modular monolith: one FastAPI process and one PostgreSQL database,
with each feature owning its router, schemas, service, repository and models.
`app/main.py` is assembly only; `app/api/v1.py` asks the gateway to mount active
routers under `/api/v1`.

### Layers

| Layer | Location | Responsibility |
|---|---|---|
| Router | `app/modules/<id>/router.py` | HTTP requests, validation, response delivery |
| Schema | `app/modules/<id>/schemas.py` | Pydantic v2 request/response models |
| Service | `app/modules/<id>/service.py` | business rules and workflows |
| Repository | `app/modules/<id>/repository.py` | database queries and transactions |
| Model | `app/models/<domain>.py` | SQLAlchemy 2 mapped classes |

Not every module needs every file immediately; the rule is that business logic
is not duplicated in routers and data access does not leak across modules.

`auth` and `office` implement the full layered shape and are the reference
patterns for future work.

### Active modules

| Module | Status | Mount | Provides | Requires |
|---|---|---|---|---|
| `auth` | active | `/api/v1/auth` | login, sessions, RBAC | database |
| `office` | active | `/api/v1/office` | files, engine health | database, office-engine |
| `academics` | planned | `/api/v1/academics` | courses, rosters | database, storage |
| `admin` | planned | `/api/v1/admin` | users, audit | database |
| `attendance` | planned | `/api/v1/attendance` | sessions, check-in | database |
| `messaging` | planned | `/api/v1/messaging` | threads | database, storage |
| `notifications` | planned | `/api/v1/notifications` | inbox, digest | database |
| `ai` | planned | `/api/v1/ai` | study companion | database, ai |

Registration lives in `app/modules/__init__.py`; manifests live in
`app/modules/<id>/module.py`. `AGORA_MODULES=auth,office` restricts a deployment.

### Adapters

| Kind | Default id | Backing |
|---|---|---|
| `database` | `postgres` | async SQLAlchemy engine + session factory |
| `ai` | `deepseek` | provider, model, base URL, key, daily token limit |
| `office-engine` | `http-engine` | conversion service URL and timeout |
| `storage` | `local-disk` | office storage driver and root |

`GET /api/v1/health` reports active modules and registered adapters.
`GET /api/v1/office/engine` resolves the `office-engine` adapter and probes its
`/health`, so clients do not need to know where the engine runs.

### Active routes

```
GET  /healthz
GET  /
GET  /api/v1/health
GET  /api/v1/
POST /api/v1/auth/{admin,lecturer,student}/login
POST /api/v1/auth/refresh
GET  /api/v1/auth/me
POST /api/v1/auth/logout
GET  /api/v1/office/files
PUT  /api/v1/office/files
GET  /api/v1/office/files/{file_id}
PUT  /api/v1/office/files/{file_id}
DEL  /api/v1/office/files/{file_id}
GET  /api/v1/office/engine
```

### Adding an API module

1. Create `app/modules/<id>/` with `module.py`, then add `schemas.py`,
   `repository.py`, `service.py` and `router.py` as the feature needs them.
2. Define the router without a prefix; declare the prefix in the manifest.
3. Register the manifest in `app/modules/__init__.py`.
4. Add a gateway test asserting the mounted path.

`app/main.py` and `app/api/v1.py` do not change.

### Database and migrations

Alembic is the schema authority. The application never calls
`Base.metadata.create_all`; `app/seed.py` only writes demo rows and assumes the
schema already exists.

```
backend/api/alembic/
├─ env.py
├─ script.py.mako
└─ versions/0001_initial_schema.py
```

The baseline revision embeds PostgreSQL DDL because extensions (`pgcrypto`,
`vector`, `pg_trgm`), generated columns, HNSW/trigram indexes, triggers and
partial indexes do not autogenerate faithfully. Later revisions should use
normal Alembic operations.

```powershell
cd backend/api
alembic upgrade head
python -m app.seed
alembic revision --autogenerate -m "describe the change"
alembic upgrade head --sql      # offline SQL review
```

### Schema domains

`app/models/` is split by domain rather than one `models.py`:

| File | Tables |
|---|---|
| `identity.py` | roles, permissions, role mappings, users, refresh tokens |
| `academics.py` | departments, students, lecturers, courses, registrations, class reps, events |
| `library.py` | documents, versions, chunks |
| `classroom.py` | geofences, lecturer status, location, meetings, messages, attendance, follow-ups |
| `notifications.py` | preferences and notifications |
| `ai.py` | chats, messages, usage |
| `office.py` | Office workspace documents and versions |
| `audit.py` | audit log |

### Alignment with the blueprint

The repository follows the blueprint's process structure and technology stack.
Some blueprint entities are still ahead of the demo schema and are introduced as
separate migrations rather than invented inline:

- institution and institution-membership tables (the current demo scopes access
  through department, course and lecturer ownership);
- object-storage metadata and processing jobs for the file pipeline;
- assignments, submissions and grading;
- background workers (Redis + Celery/Dramatiq) for extraction and embeddings.

These are documented so new work extends the same module boundaries instead of
creating parallel structures.

---

## Conversion engine (`backend/office-engine/`)

A stateless FastAPI service on port 8100. It reports available capabilities at
`/health`; the Office UI hides conversions the service cannot perform. Apache
OpenOffice/LibreOffice is used for conversion; XLSX and PPTX are handled
natively with openpyxl and python-pptx. It has no database and can be scaled
horizontally or replaced by a hosted adapter.

---

## Mobile (`mobile/`)

The Flutter client is a placeholder in this branch. Its target layout mirrors
the portal and API module ids, with the same gateway idea in Dart:

```
lib/
├─ core/gateway/          module registry + adapter gateway
├─ core/api/              HTTP client, token storage
└─ features/<feature>/    one folder per module (attendance, academics, ...)
```

See `mobile/README.md`.

---

## Environment

| Variable | Where | Effect |
|---|---|---|
| `DATABASE_URL` | API | async Postgres URL |
| `JWT_SECRET` | API | access-token signing key (32+ characters) |
| `CORS_ORIGINS` | API | comma-separated allowed origins |
| `AGORA_MODULES` | API | optional module allow-list |
| `DEEPSEEK_API_KEY` / `DEEPSEEK_MODEL` | API | AI adapter settings |
| `OFFICE_ENGINE_URL` | API | conversion engine base URL |
| `OFFICE_STORAGE_DRIVER` / `OFFICE_STORAGE_DIR` | API | storage adapter |
| `VITE_API_URL` | Office | switches repository to the API |
| `VITE_OFFICE_MODULES` | Office | optional module allow-list |
| `NEXT_PUBLIC_AGORA_MODULES` | Portal | optional module allow-list |
| `NEXT_PUBLIC_API_URL` | Portal | API base URL |

---

## Verification

```powershell
# Frontend (portal + Office)
cd frontend
npm install
npm run typecheck
npm run build                  # writes frontend/.next
npm run office:build
npm run office:sync            # refresh web/public/office-app

# API
cd ../backend/api
python -m pytest -q
python -m ruff check .
alembic upgrade head --sql     # offline migration review

# Conversion engine
cd ../office-engine
python -m pytest -q
```

The API tests cover route mounting, the Office workspace contract, password and
refresh-token primitives, and agreement between the Alembic baseline and the
SQLAlchemy metadata. They do not require a running database. PostgreSQL
integration tests require Docker or a local PostgreSQL 16 instance with the
`vector` extension.

The `frontend/package.json` pins the Linux native binaries for Turbopack, Tailwind
and lightningcss as optional dependencies. Without them, a lockfile generated on
Windows omits the platform packages and `npm ci` fails on Linux (CI and Vercel).

---

## Deploy flow

1. **Portal**: Vercel can use either project root:
   - **Root Directory = `frontend`** (recommended): `frontend/vercel.json` runs
     `npm run build` and emits `frontend/.next`.
   - **Root Directory = repository root**: the root `vercel.json` runs
     `npm --prefix frontend install` and `node vercel-build.mjs`, which builds
     the frontend workspace and copies `.next` to the repo root for Vercel.
2. **Office**: `npm run office:build`, then `npm run office:sync` copies the
   build into `frontend/web/public/office-app` before the portal build.
3. **API**: deploy `backend/api/`; run `alembic upgrade head` on startup, point
   `OFFICE_ENGINE_URL` at the engine and set `DATABASE_URL` / `JWT_SECRET`.
4. **Conversion engine**: deploy `backend/office-engine/` independently.
5. Portal, API and engine are released independently from the same repository.
   Modules stay behind their gateways; no deployable imports another feature's
   internals.

The Office refactor is behaviour-neutral: the same editors, storage schema,
sample accounts and attendance sheet load from the new module paths.
