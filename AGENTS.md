<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Agora repository guide

Agora is an academic platform built as a modular monolith from one repository:
a Next.js portal, a React Office editor, a FastAPI API, a conversion engine and
a planned Flutter shell. Read [ARCHITECTURE.md](ARCHITECTURE.md) before changing
module boundaries.

## Layout

| Path | What lives there |
|---|---|
| `apps/web/` | Next.js App Router portal (`@agora/web`) |
| `apps/office/` | React + Vite Office editor (`@agora/office`) |
| `apps/api/` | FastAPI API, SQLAlchemy models, Alembic migrations |
| `services/office-engine/` | stateless document conversion service |
| `apps/mobile/` | Flutter shell placeholder |
| `docs/` | portal architecture, Office parity, engine and scaling notes |
| `scripts/sync-office.mjs` | copies the Office build into `apps/web/public/office-app` |

## Commands

Run npm commands from the repository root.

```powershell
npm install
npm run dev                  # portal on :3000
npm run build                # portal build into the root .next
npm run typecheck
npm run lint
npm run office:dev           # Office on :5173
npm run office:build
npm run office:sync
```

```powershell
cd apps/api
pip install -e ".[dev]"
alembic upgrade head
python -m app.seed
uvicorn app.main:app --reload
python -m pytest -q
python -m ruff check .
```

```powershell
cd services/office-engine
python -m pytest -q
```

## Architecture rules

- A feature is a module manifest plus its own folder. The shell imports the
  manifest, never another feature's internals.
- Prefixes and mount points live in manifests, not in `main.py` or `App.tsx`.
- API modules use the layered shape: `schemas → router → service → repository →
  model`. Business rules stay in services; repositories own queries.
- Cross-module access goes through services or repositories, not another
  module's tables.
- External capabilities are adapters (database, AI, storage, engine). Add a
  registration in the gateway defaults rather than a direct import.
- Planned modules register with `status="planned"` and mount nothing.

## Database rules

- Alembic is the schema authority. Never call `Base.metadata.create_all` in
  runtime code or the seed.
- Do not edit an applied revision. Add a new revision with
  `alembic revision --autogenerate -m "..."`, then review the generated SQL.
- The baseline revision intentionally embeds PostgreSQL DDL for extensions,
  generated columns, HNSW/trigram indexes and triggers. Preserve that.
- Keep `apps/api/tests/test_schema_contract.py` green when adding models.
- `app/seed.py` is idempotent demo data only; it assumes `alembic upgrade head`
  has run.

## Product constraints

- Preserve portal behaviour, attendance logic, seed accounts and test selectors.
- The Office build in `apps/web/public/office-app` is tracked on purpose. Do not
  add it to `.gitignore`.
- Keep the warm-white visual language: no excessive purple, green emphasis or
  gradients.
- Preserve code splitting: Dashboard, DocEditor, SheetEditor and SlidesEditor
  stay separate chunks.
- `docs/office-feature-parity.md` is the gap list and replacement specification
  for Documents, Sheets and Slides. Check it before claiming feature parity.

## Deployment

- Vercel builds the repository root with `npm run build`. `apps/web/next.config.ts`
  sets `distDir: "../../.next"` so the existing project still detects output.
- API and engine deploy from `apps/api/` and `services/office-engine/`.
- `docker-compose.yml` runs PostgreSQL, `alembic upgrade head`, the seed, the API
  and the engine for local integration work.
