# Agora Office — Scalability & Upgrade Path

This document answers one question: **if we grow this later, are we locked in?**

Short answer: the architecture has clean seams for growth. There is **one**
decision that matters early (the document editor engine), and this document
records it explicitly so it is a choice, not an accident.

---

## 1. Architecture at a glance

```
React editors (Documents · Sheets · Slides)
        │  (components only speak to typed data + repository)
        ▼
  frontend/office/src/lib/repository.ts   ← storage seam (localStorage now, API later)
  frontend/office/src/lib/formula.ts      ← pure, testable formula engine
  frontend/office/src/lib/engine.ts       ← document engine client (HTTP)
        │
        ▼
  backend/office-engine (FastAPI, stateless, :8100)
        │
        ▼
  soffice --headless (AOO/LibreOffice)  +  openpyxl / python-pptx
```

The Agora backend (`backend/api/`) is a separate FastAPI service with a modular
router layout (`app/modules/*`, `app/api/v1.py`) and an active, layered Office
module with `OfficeDocuments` / `OfficeDocumentVersions` models.

---

## 2. What is already scalable (low upgrade risk)

| Area | Why it scales | Upgrade cost |
|---|---|---|
| **Formula engine** (`lib/formula.ts`) | Pure functions, no React/DOM, dependency-tracked, cycle-safe. Functions can be added one `case` at a time. | Low — additive |
| **Office engine** (`backend/office-engine/app.py`) | Stateless FastAPI; scales horizontally behind a load balancer; native XLSX/PPTX paths need no binary. | Low |
| **Type model** (`types.ts`) | Single source of truth for Doc/Sheet/Slides/Elements/Rules. New fields are additive and optional. | Low |
| **Sheet & slide data** | Plain JSON (cells map, slides array, elements list) — trivially serializable and versionable. | Low |
| **Backend modules** | `app/modules/{academics,attendance,auth,...}` + one v1 router. Office is already an active module. | Low |

## 3. Seams we added specifically to avoid lock-in

### 3.1 Storage repository (added)
`frontend/office/src/lib/repository.ts` defines `OfficeRepository { load, save }` with:
- `LocalRepository` — schema-versioned localStorage
- `ApiRepository` — talks to `/api/v1/office/files` with a bearer token
- `getRepository()` — chooses based on `VITE_API_URL`

Components never touch `localStorage` or `fetch` for persistence. Moving to the
backend is: set `VITE_API_URL`, call `setTokenProvider(...)` after login.
**No component rewrite required.**

### 3.2 Schema versioning + migration (added)
`frontend/office/src/lib/storage.ts` persists `{ version, files }` and runs `migrateFile()` on
load. Older bare-array payloads still load. Future shape changes are a new
`if` block, not a data wipe.

### 3.3 Document schema in one place (added)
`frontend/office/src/components/documents/editor/config.ts` defines the entire document schema
(StarterKit + text style + tables + images + page break). Adding a feature
(e.g. comments, footnotes, track-changes marks) is a new extension in this
file, not edits scattered through the toolbar.

### 3.4 Engine client isolation (already present)
All conversion/import/export lives in `frontend/office/src/lib/engine.ts`. Swapping AOO for
LibreOffice, or adding a UNO bridge later, is a client + service change.

### 3.5 Code-split editors (added)
Editors are loaded with `React.lazy`. The initial dashboard bundle is ~61 kB
gzip; Tiptap (~160 kB gzip) loads only when a document is opened. Keeps the
first paint fast on weak connections and lets each editor grow independently.

---

## 4. Document editor engine — RESOLVED (Tiptap / ProseMirror)

**Decision:** documents now use **Tiptap (ProseMirror)** with a canonical
**TipTap JSON** document, matching the backend's `OfficeDocuments.content`
("TipTap JSON stored as TEXT"). The old `contentEditable` + `execCommand`
implementation has been replaced.

Why this matters for "proper MS Word replacement":

- Structured document model enables **track changes, comments, footnotes,
  reliable undo trees and collaborative editing (Yjs)** later — none of which
  `contentEditable` could support safely.
- Cross-platform consistency: the same JSON renders identically everywhere and
  can be converted server-side.
- No more `execCommand` (deprecated) in the document path.

Layout:

```
src/components/documents/
  DocEditor.tsx            ← UI shell (toolbar, modals, statusbar)
  editor/config.ts         ← document schema (extensions) in one place
  editor/extensions.ts     ← custom PageBreak node
  editor/doc-json.ts       ← pure helpers (headings, page-break count, find/replace)
```

`DocData` stores `content` (canonical TipTap JSON) plus `html` (derived, used
for print/engine export and to open legacy files). Older HTML-only documents
still load and are converted by the editor on open.

Sheets and Slides remain structured JSON and evolve independently.

---

## 5. Known constraints (by design, not bugs)

| Constraint | Impact | Mitigation path |
|---|---|---|
| localStorage ~5 MB | Base64 images and large docs hit the cap | Repository → API + object storage (S3/R2) |
| Client and server IDs | Local `uid()` values exist before the API sync | API keeps UUIDs plus `clientId`; map on save |
| Auth is host-provided | Standalone demo uses local storage; the portal supplies the token | `setTokenProvider()` + login gate in the host |
| No unit tests (browser playtests only) | Formula changes are riskier | Add Vitest for `formula.ts` (pure, easy); three playtest suites cover UI paths |
| Draft-state is in-memory in editors | Fine for single user | Real-time later needs CRDT (Yjs) behind the repository |
| Rich features still pending | Track changes/comments/footnotes not built yet | The Tiptap schema in §4 is the base to add them without a rewrite |

---

## 6. Suggested upgrade sequence (when the time comes)

1. **Done:** repository seam + schema versioning.
2. **Done:** documents migrated to Tiptap with TipTap JSON (§4).
3. **Done:** `backend/api/app/modules/office/` exposes `/api/v1/office/files`
   (whole workspace plus per-file endpoints) and stores documents, sheets and
   slides as `OfficeFile` snapshots. Set `VITE_API_URL` and call
   `setTokenProvider()` after login.
4. **When files grow:** move blobs/images out of JSON into object storage.
5. **When collaboration is needed:** add Yjs/CRDT behind the same repository
   interface; the editors stay unchanged at the data boundary.
6. **Before scaling teams:** add Vitest unit tests for `formula.ts`,
   `doc-json.ts` and the repository, then CI.

---

## 7. Verdict

- **Not locked in on storage** — repository seam + schema migrations.
- **Not locked in on formats** — documents are canonical TipTap JSON (matches
  the backend); sheets/slides are typed JSON.
- **Not locked in on the editor** — ProseMirror is the same engine family used
  by collaborative editors; track changes/comments/footnotes/Yjs are additive.
- **Not locked in on the engine** — stateless service with a thin client.

Scale path is: **1 browser → API sync → multi-service**, and the document
model already matches what the backend stores. No known structural blocker.
