# Agora Office: A Source-Grounded Roadmap to a Credible, Globally Capable Office Suite

> **Layout note:** this document predates the `architecture-remodel` monorepo move.
> `backend/` is now `backend/api/`, `agora-office/` is `frontend/office/`,
> `office-engine/` is `backend/office-engine/`, the portal `src/` is
> `frontend/web/` and `public/office-app/` is `frontend/web/public/office-app/`.
> The analysis and decisions are kept as the historical record.

**Status:** Working roadmap  
**Audit snapshot:** `agora suite` @ `67ba9bf`; portal @ `8d0d05f`  
**Scope:** `agora-office/` (React/Vite), `office-engine/` (FastAPI + LibreOffice), `backend/app/modules/office/` (API), portal `/office` embed  
**Planning horizon:** 6–9 months of solo/part-time delivery, split into shippable phases

---

## Executive summary

Agora Office is not starting from zero. It already has three working editors, a design system, a headless conversion engine, an attendance-sheet workflow, and a portal integration. The editors are real: TipTap/ProseMirror for documents, a custom formula engine and grid for spreadsheets, and a canvas-style slide editor with presenter mode. That is a credible foundation.

The platform underneath is not yet credible. The office backend cannot import, JWT verification is broken by design, the office API reads the token from the wrong place, the router and database schema disagree, the client repository contract does not match the server, localStorage failures are swallowed, and slide JSON can inject HTML. Those are not polish items. They are the difference between a demo and a product a lecturer can trust with a semester's work.

This roadmap is deliberately global-first. Agora Office must work for a university in Lagos, London, Nairobi, Manila, São Paulo, or Berlin: any paper size, currency, date format, time zone, language, academic calendar, grading scale, and institution type. Nigerian universities are the first design partners because their constraints are sharp and their workflows are concrete, but nothing in the architecture or product should be hardcoded to Nigeria. Designing for the hardest real conditions — intermittent power, weak networks, low-end Android devices, data-cost sensitivity — produces a better product everywhere. That is the strategy, not a regional limitation.

### The verdict in one paragraph

Agora Office can become a credible alternative to Microsoft Office for the workflows most university staff and students actually perform — writing course materials, marking attendance, preparing results, building lecture slides, and exchanging DOCX/XLSX/PPTX/PDF files — if it stops behaving like a browser demo and becomes a reliable, local-first, globally localizable document platform. It should not attempt full Word/Excel/PowerPoint parity. It should win on trust, speed, offline tolerance, academic workflow depth, and total cost of ownership.

### What already exists

| Area | What is real today | Source |
|---|---|---|
| Document editor | TipTap/ProseMirror editing, canonical JSON + derived HTML, page settings, print CSS, find/replace, outline, word count, manual page breaks | `agora-office/src/components/documents/DocEditor.tsx` |
| Spreadsheet | Grid, tabs, styles, merges, conditional formatting, filters, charts, formulas, CSV/XLSX/ODS paths, attendance import | `agora-office/src/components/sheets/SheetEditor.tsx` |
| Slides | Slide canvas, themes, elements, notes, transitions, presenter mode, PPTX/JSON paths | `agora-office/src/components/slides/SlidesEditor.tsx` |
| Persistence seam | `LocalRepository` / `ApiRepository`, schema v2 migration, 500 ms whole-workspace autosave | `src/lib/repository.ts`, `src/lib/storage.ts`, `src/App.tsx` |
| Conversion engine | FastAPI, headless LibreOffice, native XLSX via openpyxl, native PPTX via python-pptx, macro-safe profile, upload/timeout limits | `office-engine/app.py` |
| Portal integration | Full-screen `/office` embed, lecturer gate, signed-in name handoff, student denial screen | `agora/src/app/office/page.tsx` |
| Backend | Office document/version models, migration, router skeleton | `backend/app/modules/office/router.py`, `backend/app/models.py`, `backend/db/migrations/0001_init.sql` |

### Top findings that must be fixed before calling this a product

| # | Severity | Finding | Evidence |
|---|---|---|---|
| 1 | **Critical** | JWTs are signed and verified with a fresh random secret on every call, so no token can ever validate. Refresh-token helpers have the same defect. | `backend/app/core/security.py:52,58,72,82` |
| 2 | **Critical** | The office router imports `Settings` from `app.core.security`, which does not define it. The office router — and therefore `app.api.v1` — cannot import. | `backend/app/modules/office/router.py:15` |
| 3 | **Critical** | Office endpoints declare `authorization` as a plain query parameter instead of an `Authorization` header. The client sends a header, so the server never sees the token. | `router.py:43,78,177` |
| 4 | **Critical** | Router, SQLAlchemy models, and migration disagree: router uses `uploaded_by`, `doc_type`, `week`, `visibility`; models use `lecturer_id`, `template`, `status`, `published_document_id`. Inserts omit required columns. | `router.py`, `models.py:1224–1289`, `0001_init.sql:631–655` |
| 5 | **High** | The API contract does not match `ApiRepository`: `GET /files` returns a bare list but the client expects `{files}`; `PUT /files` expects one file but the client sends `{files}`; no per-file GET; versions are written only on first insert; DELETE does not check ownership. | `repository.ts`, `router.py` |
| 6 | **High** | localStorage quota failures are caught and logged, then ignored; the UI still reports "Saved". A full browser can silently lose a lecturer's work. | `src/lib/storage.ts:78–83`, `src/App.tsx` save path |
| 7 | **High** | Slide JSON import accepts arbitrary slide objects, and titles/bodies are rendered with `dangerouslySetInnerHTML`. A crafted `.json` file can execute script in the app origin. | `App.tsx:220–223`, `SlidesEditor.tsx:701,719` |
| 8 | **High** | The conversion engine is unauthenticated, has no job queue, allows two concurrent conversions, trusts localhost CORS defaults, and accepts 25 MB uploads. | `office-engine/app.py:41–44,179,223` |
| 9 | **Medium–High** | The portal service worker uses a fixed `agora-v1` cache and serves `office-app` assets cache-first. `office:sync` does not bump the cache, so users can keep running an old Office build. | `agora/public/sw.js:2,41–50`, `frontend/scripts/sync-office.mjs` |
| 10 | **Medium** | Document pagination is not measured: page count is `1 + manual page breaks`. Formula coverage is roughly 42 functions with a 5,000-cell range cap; no dates, lookups, cross-sheet references, or dynamic arrays. PPTX export is structurally valid but not a desktop layout engine. | `DocEditor.tsx:215`, `formula.ts:581`, `SlidesEditor.tsx` |

### Recommended sequence

1. **Make it honest and safe (Phase 0).** Fix auth, imports, schema alignment, API contract, ownership checks, XSS, quota errors, save-state truth, cache versioning, and documentation. No new features.
2. **Make persistence trustworthy (Phase 1).** Move documents and assets to IndexedDB, implement per-file sync with versions and conflict copies, wire the portal token, and make offline/online transitions explicit.
3. **Make fidelity good enough (Phase 2).** Build a fixture corpus and round-trip tests for DOCX/XLSX/PPTX/PDF; fix the failures that matter to real files; introduce measured pagination and font strategy.
4. **Make academic workflows excellent (Phase 3).** Attendance, results, course materials, handouts, and print/PDF — configurable for any institution, calendar, grading scheme, and locale.
5. **Make it fast everywhere (Phase 4).** PWA, mobile editor layouts, virtualization, image compression, data-saver mode, low-end Android performance budgets.
6. **Make it institutional (Phase 5).** Sharing, published view-only documents, comments, version history, audit logs, quotas, admin controls, backup/restore, accessibility and i18n hardening.
7. **Differentiate (Phase 6).** AI assistance with cost controls, deep portal integration, and academic templates that no generic Office clone offers.

---

## 1. What "credible MS Office competitor" means

### 1.1 The credibility test

A product is credible when a real user can complete a real job without babysitting it. For Agora Office, that means passing five tests repeatedly, on ordinary hardware and ordinary networks, anywhere in the world:

1. **No data loss.** A lecturer can edit for an hour, lose power, reopen the browser, and recover the work. A failed save is visible, retryable, and never reported as success.
2. **Files round-trip.** A DOCX from Word, an XLSX from Excel, and a PPTX from PowerPoint open with acceptable fidelity; edits export back to files that open without repair prompts. PDF is a first-class output.
3. **The academic job is faster than Office.** Attendance for a 300-student class, a results sheet, a course outline, a handout, and a lecture deck take fewer clicks and less data than the Microsoft equivalent.
4. **It works on the devices people actually own.** A $100–$200 Android phone, a five-year-old Windows laptop, a 2G/3G connection, and a browser with 2 GB of RAM left. No mandatory desktop app, no mandatory engine, no 20 MB initial download.
5. **It is safe by construction.** Students cannot reach lecturer-only APIs. A shared or published document cannot execute script. Institution A cannot read Institution B's files. The server enforces ownership, not the UI.

If any one of those fails, the product is a demo, regardless of how many features it lists.

### 1.2 What we will not claim or build

Credibility also means refusing the wrong race:

- **Full OOXML parity.** Word, Excel, and PowerPoint have decades of layout, formula, and rendering behavior. Agora should target the files and workflows its users actually exchange, not every feature in the specification.
- **Pixel-identical pagination in the browser.** Browser text layout differs from Word. The honest options are measured layout with a shared font metric strategy, or server-side rendering through LibreOffice for final PDF. The roadmap uses both: fast approximate pagination in the editor, authoritative pagination in export.
- **VBA/macros and arbitrary add-ins.** Macros are a security and compatibility liability. Agora should support safe automation through its own API and templates, not execute Office macros.
- **Real-time multi-user co-editing in the first release.** It is expensive, hard to make offline-safe, and not the first reason a lecturer chooses a tool. Versioning, sharing, and comments come first; live collaboration can follow.
- **Desktop publishing, huge datasets, and scientific plotting.** These are separate products. Agora should be excellent at academic documents, modest spreadsheets, and lecture slides.
- **A browser port of OpenOffice.** The existing assessment is correct: OpenOffice is a C++/UNO/VCL desktop suite with no practical web build. The architecture is a modern web UI plus a headless conversion engine, not a port.

### 1.3 Design principles

| Principle | What it means in code and product |
|---|---|
| **Global-first** | No hardcoded country, currency, calendar, grading scale, paper size, name format, address format, or language. Use locale data and institution configuration. |
| **Local-first** | The editor works without a network. IndexedDB is the working copy; the server is a sync and backup target. |
| **Progressive enhancement** | Core editing and export-to-PDF via the browser work without the engine. The engine adds high-fidelity import/export when reachable. |
| **One source of truth per document** | Canonical JSON for each editor; derived HTML only for export/preview. No dual-write ambiguity. |
| **Server-authoritative security** | RBAC and ownership are enforced in the API, not hidden in the UI. The client is untrusted. |
| **Small by default** | Route-level code splitting, lazy editors, compressed images, no mandatory fonts, no engine download. |
| **Accessible and internationalized** | WCAG 2.2 AA targets, keyboard navigation, screen-reader labels, locale-aware formatting, RTL-ready layout primitives. |
| **Observable** | Save failures, conversion failures, and sync conflicts are measured, not guessed. |

---

## 2. Method and audit scope

This roadmap is based on a direct read of the Office implementation, not a generic feature list. The audit covered:

- Every TypeScript/TSX file in `agora-office/src/` (≈4,886 lines) and `index.css` (1,267 lines).
- `office-engine/app.py` (≈820 lines), its requirements, Dockerfile, and pytest suite (5 tests).
- The backend office router (≈200 lines), office models (`models.py:1224–1289`), migration (`0001_init.sql:631–655`), security helpers, and API registration.
- The portal `/office` embed, the `office:sync` build-and-publish script, the portal service worker, and the portal auth/store shape.
- The three manual Playwright playtest scripts (≈18 + 34 + 10 checks) and the engine tests.

The audit did not treat comments or README claims as evidence. Where the code and the documentation disagreed, the code won. Line references are to the audit snapshot and will drift as the code changes; the file and symbol names are the durable references.

### Code size at audit time

| Area | Lines | Notes |
|---|---:|---|
| Office frontend TS/TSX | ≈4,886 | Includes editors, dashboard, lib, types |
| Office CSS | 1,267 | Design system, responsive rules, print rules |
| `office-engine/app.py` | ≈820 | FastAPI, LibreOffice wrapper, native XLSX/PPTX |
| Backend office router | ≈200 | Skeleton with contract/schema defects |
| Engine tests | 5 cases | Health, rejection, XLSX round-trip, PPTX round-trip |

The small codebase is an advantage: the fixes in Phase 0 and Phase 1 are tractable for a solo developer. It is also a warning: the current surface is narrow, and the roadmap must add depth without turning the app into an unmaintainable monolith.

---

## 3. Market and usage context: global product, sharp launch segment

### 3.1 The global realities the product must handle

These are not "developing-country features." They are ordinary conditions for a large share of the world's students and staff, including rural and remote users in high-income countries:

- **Intermittent connectivity.** Campus Wi-Fi drops, mobile data is metered, and power cuts interrupt sessions. The editor must never depend on a live connection.
- **Low-end devices.** Android phones with 2–4 GB RAM, older Chromebooks, and Windows laptops with integrated graphics. The initial bundle and the spreadsheet grid are the main risks.
- **Data cost sensitivity.** Users notice a 5 MB download. Images, fonts, and engine payloads must be optional and compressed.
- **File exchange reality.** People share DOCX/XLSX/PPTX/PDF through email, WhatsApp, Telegram, learning management systems, and USB drives. Export fidelity is a social requirement, not a checkbox.
- **Institutional diversity.** Semesters, trimesters, quarters, and year-round calendars; 4.0, 5.0, 7.0, percentage, and letter-grade systems; GPA, CGPA, WAM, ECTS, and custom schemes; A4, Letter, Legal, and custom paper.
- **Language and script diversity.** English, French, Arabic, Portuguese, Swahili, Hausa, Yoruba, Igbo, Hindi, Spanish, and more; RTL scripts; local names and addresses; local date and number formats.
- **Legal and data-protection diversity.** GDPR, NDPR, POPIA, LGPD, FERPA-like rules, institutional retention policies, and data-residency expectations.
- **Accessibility.** Public institutions increasingly require WCAG conformance; keyboard-only and screen-reader users are not an edge case.

### 3.2 Why Nigerian universities are the launch segment

Nigerian universities are a strong first market because the constraints are explicit and the workflows are concrete:

- Large lecture classes make attendance and results processing painful in generic tools.
- Data costs and power reliability make local-first editing a visible advantage.
- Lecturers commonly exchange DOCX/XLSX/PDF files with colleagues, external examiners, and accreditation bodies.
- The Agora portal already models lecturers, courses, students, and attendance, so Office can integrate with a real academic graph rather than a generic file locker.
- A successful pilot in this environment is a strong proof point for other markets with similar constraints.

But the launch segment must not become the schema. The product should ship with **institution configuration** and **locale packs**, not Nigeria-specific branches. A university in Ghana, Kenya, India, the Philippines, or the UK should be able to use the same build with different settings.

### 3.3 Design responses to global requirements

| Requirement | Design response | Where it lands |
|---|---|---|
| Any country/locale | ICU-style message catalogs, `Intl` formatting, locale-aware parsing, RTL-ready CSS logical properties | Phase 0 foundations, Phase 5 hardening |
| Any academic calendar | Institution-configured terms, weeks, and attendance rules; no hardcoded 15-week semester | Phase 3 |
| Any grading scheme | Configurable grade scales, pass marks, GPA/CGPA/WAM/ECTS calculators, custom formulas | Phase 3 |
| Any paper size | A4, Letter, Legal, custom dimensions; unit-aware margins (mm/in) | Phase 2 |
| Any currency | `Intl.NumberFormat` with institution currency; no hardcoded symbols | Phase 0/3 |
| Any language | Externalized strings, pluralization, date/number parsing, font fallback | Phase 5 |
| Any institution | Multi-tenant data model, institution-scoped roles and quotas | Phase 1/5 |
| Any device | Responsive editors, virtualization, low-data mode, performance budgets | Phase 4 |
| Any legal regime | Configurable retention, export, deletion, audit, and residency controls | Phase 5 |

**Non-negotiable:** no `NGN`, `₦`, `Nigeria`, `matric`, `CGPA`, `15 weeks`, `A4`, or English-only strings in core logic. These belong in configuration, templates, or locale packs.

---

## 4. Current state: source audit

### 4.1 Topology and deployment

```
Portal (Next.js, Vercel)
  └── /office  ──embed──►  /office-app/index.html
                              │
                              ▼
                     Agora Office (Vite/React)
                       ├── LocalRepository (localStorage today)
                       ├── ApiRepository (contract not wired)
                       └── HTTP ──► office-engine (FastAPI :8100)
                                      ├── soffice --headless
                                      └── openpyxl / python-pptx

Backend (FastAPI)
  └── /api/v1/office  ──► PostgreSQL office_documents / office_document_versions
```

- The Office UI is a standalone Vite/React app built into the portal at `public/office-app` and embedded full-screen at `/office`. This avoids a second web server for the UI.
- `npm run office:sync` rebuilds the Office app and republishes it into the portal.
- The portal passes the signed-in lecturer's name via `?name=`. It does not pass an auth token yet.
- The conversion engine is a separate service. It can run locally or on any HTTPS host. The UI degrades if it is absent, but XLSX/PPTX export depends on it.
- Documents are browser-local until the API sync is wired. That is acceptable for a pilot only if the UI is honest about it.

### 4.2 Document editor

**What works.** `DocEditor.tsx` uses TipTap/ProseMirror with a canonical JSON document (`DocData.content`) and derived HTML for print/export and legacy files. It supports headings, lists, tables, links, images, text alignment, font family/size, colors, highlights, find/replace, an outline panel, word/character counts, manual page breaks, and print CSS. Page settings include margins, orientation, paper size, header, footer, and page numbers. Import paths include HTML (sanitized in `App.tsx:164`) and engine-backed document conversion.

**What is not real yet.**

- **Pagination is a count, not a layout.** `DocEditor.tsx:215` computes `pages: 1 + countNodes(json, 'pageBreak')`. The page count does not reflect content height, font metrics, tables, images, or margins. The on-screen "pages" are a visual approximation; the status bar can be wrong.
- **Headers and footers are settings, not a measured page model.** They are applied through print CSS and page chrome, but there is no per-page layout engine that guarantees they avoid content or repeat correctly across arbitrary documents.
- **Export fidelity depends on the engine.** Without LibreOffice, DOCX/ODT/PDF conversion is unavailable. The UI should say this clearly and offer a browser print-to-PDF fallback.
- **The document model is HTML/ProseMirror-centric.** It does not yet model tracked changes, comments, footnotes, endnotes, cross-references, fields, citations, or section breaks with independent headers. Those are Phase 2+ decisions, not hidden features.
- **Large documents are not performance-tested.** TipTap can handle long documents, but there is no evidence of a 100-page stress test, image-heavy documents, or low-end Android behavior.

**Implication.** The document editor is a solid writing surface, not yet a Word replacement for complex academic documents. The roadmap should make the common academic document excellent — course outlines, lecture notes, handouts, letters, reports, exams — before chasing advanced Word features.

### 4.3 Spreadsheet editor

**What works.** `SheetEditor.tsx` implements a tabbed grid with cell editing, formulas, styles (bold/italic/underline, alignment, wrap, colors, backgrounds, number formats), merges, conditional formatting, filters, charts, row/column insertion and deletion, CSV import/export, XLSX import/export through the engine, ODS export through the engine, and an attendance-sheet factory/import path. The formula engine is pure TypeScript with dependency tracking and recalculates the sheet.

**What is limited.**

- **Formula coverage is narrow.** `formula.ts` supports roughly 42 function names, centered on arithmetic, aggregation, text, and basic conditionals. There are no date functions, lookup functions (VLOOKUP/XLOOKUP/INDEX/MATCH), cross-sheet references, dynamic arrays, or financial functions. Real university results sheets often use lookups and date logic.
- **Range expansion is capped at 5,000 cells.** `formula.ts:581` returns an empty range above that size. A 300-student attendance sheet with multiple weeks can approach or exceed this depending on layout.
- **The grid is not virtualized.** The audited code renders a plain table. Large sheets will become slow and memory-heavy on low-end devices.
- **XLSX/ODS fidelity depends on the engine.** Native export is structurally valid, but styles, charts, conditional formats, and formulas may not survive every round trip.
- **Charts are app-native.** They are useful for teaching and reports, but they are not Excel chart objects and will not round-trip identically.
- **Attendance is a template, not a complete workflow.** The sheet factory and import path exist, but roster sync, offline marking, validation, summaries, and export to the portal's attendance model are not end-to-end.

**Implication.** The spreadsheet is good enough for modest academic tables and attendance, but not for a 10,000-row dataset or a finance department. The roadmap should optimize for the academic sheet: attendance, results, grade books, budgets, and simple analytics.

### 4.4 Slides editor

**What works.** `SlidesEditor.tsx` provides a slide rail, canvas, themes, title/body editing, text boxes, shapes, images, background images (3 MB limit), speaker notes, transitions, alignment, presenter mode, PPTX export/import through the engine, and JSON export/import. It is a practical lecture-deck tool.

**What is limited or unsafe.**

- **The slide model is not a desktop layout engine.** Elements are absolutely positioned in a canvas; there is no constraint system, master slide inheritance, text autofit, or guaranteed PPTX layout fidelity.
- **JSON import is unsafe.** `App.tsx:220–223` accepts any object with a `slides` array and stores it. `SlidesEditor.tsx:701,719` renders `slide.title` and `slide.body` with `dangerouslySetInnerHTML`. A malicious `.json` file can execute script in the Office origin, which is the same origin as the portal embed.
- **PPTX round-trip is structural, not visual.** The engine writes valid PPTX, but complex layouts, fonts, and effects will not match PowerPoint exactly.
- **Presenter mode is single-window.** There is no separate presenter view, timer, or audience display.
- **No real-time collaboration or comments.** Sharing is export-based.

**Implication.** Slides are good enough for straightforward lecture decks. The roadmap should prioritize safety, template quality, and reliable PDF/PPTX export over animation and transition parity.

---
### 4.5 Persistence and the repository seam

**What exists.** `storage.ts` defines `SCHEMA_VERSION = 2`, stores the entire workspace under `agora-office-files-v1`, and runs a forward-migration function on load. `repository.ts` defines a clean `OfficeRepository` interface with `load()` and `save(files)`. `LocalRepository` uses localStorage; `ApiRepository` uses `fetch` with a bearer token. `App.tsx` owns the `files` array, loads it on mount, and autosaves the whole workspace on a short debounce (≈500 ms).

**Why it is not trustworthy yet.**

- **Whole-workspace writes.** Every keystroke eventually rewrites every document in the workspace. One large slide deck or image-heavy document can push the payload toward the browser quota and slow every save.
- **Silent quota failure.** `storage.ts:78–83` catches the exception and logs it. The user is not told, and `App.tsx` sets the save state to `saved` regardless of repository success. This is the single most dangerous UX bug in the product.
- **No per-file API.** `ApiRepository.load()` expects `{ files }`, but the backend `GET /files` returns a bare array. `ApiRepository.save()` sends `{ files }`, but `PUT /files` expects one file. There is no `GET /files/{id}`, so a single document cannot be refreshed independently.
- **No versioning in practice.** The backend writes a version row only on first insert. Edits overwrite the document with no history, no restore, and no conflict detection.
- **No conflict handling.** Two tabs or two devices editing the same file will overwrite each other. There is no `If-Match`, no server version, and no conflict copy.
- **No asset store.** Images and slide backgrounds are data URLs inside JSON. A few 3 MB backgrounds can exhaust localStorage and bloat every save. IndexedDB is not used.
- **No backup/restore.** A user can clear browser data and lose everything. There is no export-all, no restore point, and no server copy in local mode.
- **No tenancy.** The frontend file shape has no institution ID; the backend office table has no institution ID. Multi-institution deployment would leak across tenants unless every query is scoped by lecturer ownership, which is not enforced today.

**Implication.** Persistence is the product's foundation. Phase 1 must replace localStorage with IndexedDB, split metadata from content and assets, add per-file sync with versions and conflict copies, and make save failures loud and recoverable. No amount of editor polish compensates for losing a lecturer's work.

### 4.6 Conversion engine

**What works.** `office-engine/app.py` is a stateless FastAPI service that:

- Detects a headless LibreOffice/Apache OpenOffice binary and reports capabilities through `/health`.
- Converts documents to PDF/ODF/legacy formats through `soffice --headless`.
- Imports DOCX/ODT and similar formats to HTML for the document editor.
- Imports and exports XLSX natively with openpyxl (values, formulas, styles, merges).
- Imports and exports PPTX natively with python-pptx (titles, bodies, notes, elements).
- Uses a dedicated LibreOffice profile, macro security level 3, timeouts, and a semaphore to avoid macro execution and runaway conversions.

**What is missing or risky.**

| Area | Current state | Risk |
|---|---|---|
| Authentication | None. Anyone who can reach the port can upload and convert files. | Abuse, data exposure, resource exhaustion |
| Queue | In-process `asyncio.Semaphore(2)` | Requests queue in memory; restarts lose work; no fair scheduling |
| Upload limit | 25 MB (`MAX_UPLOAD_MB`) | Too small for image-heavy decks; too large for an unauthenticated endpoint |
| Timeout | 90 s (`CONVERT_TIMEOUT`) | Long jobs block workers; no progress or cancellation |
| CORS | Localhost-oriented defaults | Production portal origin must be explicit; wildcard would be unsafe |
| Storage | Temp directories, response bodies | No object storage, no job persistence, no signed URLs, no cleanup guarantees |
| Caching | None | The same textbook chapter is converted repeatedly |
| Observability | Basic logs | No metrics, request IDs, conversion success rates, or alerting |
| Sandboxing | Dedicated profile + macro security | Container isolation, non-root user, read-only FS, and network egress rules are not documented as enforced |
| Tests | 5 pytest cases | Covers health, rejection, XLSX and PPTX round-trip; no DOCX/PDF fixtures, no fuzz, no load tests |

**Implication.** The engine is a useful local tool, not a production service. Phase 2 should turn it into an authenticated job service with object storage, a queue, caching, and metrics. Until then, the UI must treat it as optional and never make core editing depend on it.

### 4.7 Backend office module

The office backend is the weakest part of the stack. It is a skeleton that cannot run and does not match its own database.

**Blockers and defects.**

1. **Import failure.** `router.py:15` imports `Settings` from `app.core.security`, which does not define `Settings`. Importing the office router fails, which breaks `app.api.v1` and therefore the API application.
2. **Broken JWT.** `security.py:52` signs with `secrets.token_urlsafe(32)` and `:58` verifies with a new random secret. Every token is invalid. `:72` and `:82` repeat the defect for refresh tokens. This affects the entire backend, not just Office.
3. **Wrong auth location.** `router.py:43,78,177` declares `authorization` as a query parameter. The client sends an `Authorization` header. Auth is never seen, and tokens can leak into logs and browser history.
4. **Schema drift.** The router uses `uploaded_by`, `doc_type`, `week`, and `visibility`. The model and migration use `lecturer_id`, `template`, `status`, and `published_document_id`. Inserts omit required `template`/`status` columns, so they would fail even if auth worked.
5. **Contract drift.** `GET /files` returns a bare list without authentication; the client expects `{ files }`. `PUT /files` expects one file; the client sends `{ files }`. There is no per-file GET. Versions are written only on first insert. DELETE does not verify ownership.
6. **No tenancy or RBAC.** There is no institution scoping, no role dependency, no ownership check on read/update/delete, and no distinction between lecturer and student. The portal gate is UI-only.
7. **No validation or quotas.** Request bodies are ad hoc dictionaries. There are no Pydantic schemas, size limits, allowed content types, per-user quotas, rate limits, or audit records.
8. **No soft delete or restore.** Deletes are destructive. There is no trash, no retention policy, and no admin recovery.
9. **No OpenAPI contract tests.** The frontend and backend can drift indefinitely without a failing test.

**Dependency: portal auth is still demo-grade.** `agora/src/lib/store.tsx` stores a demo state under `agora-demo-state-v1` with an `accessCode`; it does not issue or persist a real JWT. The `/office` embed passes only `?name=`. Until the portal has real authentication and token refresh, Office API sync cannot be secure end-to-end. This is a cross-project dependency, not an Office-only fix.

**Implication.** Phase 0 must repair the import, JWT secret, header auth, schema alignment, and ownership checks before any sync work. Phase 1 should replace the router with a typed, tested API that matches the repository contract.

### 4.8 Portal integration, PWA, and deployment

**What works.** The portal `/office` page is a client component that checks the current role, denies students with a clear screen, and embeds `/office-app/index.html` full-screen for lecturers. It passes the signed-in lecturer's name via `?name=`, and the Office dashboard greets that name. The Office app is built into the portal by `frontend/scripts/sync-office.mjs`, so one deployment serves both.

**What is fragile.**

- **Service-worker staleness.** `public/sw.js` uses a fixed cache name `agora-v1` and serves static assets cache-first, including `/office-app/*`. `office:sync` copies a new build but does not change the cache name or asset URLs. Users can keep an old Office build indefinitely.
- **No Office-specific PWA.** The Office app has no manifest and no service worker of its own. Offline behavior depends on the portal worker and on assets the user has already visited. A first-time offline open fails.
- **Navigation fallback is coarse.** The worker falls back to `/office-app/index.html` for any `/office-app/` navigation, which is acceptable for a single-page app but does not precache the editor chunks.
- **No update UX.** There is no "new version available, reload" prompt, no build hash in the UI, and no cache-busting strategy tied to the build.
- **Vercel limits.** The static portal and Office UI can run on Vercel, but the conversion engine cannot. It needs a separate HTTPS host with LibreOffice, memory, and a persistent queue/storage. The API also needs a database and secrets. The UI must not assume same-origin `/api`.
- **Environment drift.** `VITE_ENGINE_URL` defaults to `http://localhost:8100`; production must set it explicitly. Mixed-content blocking will break an HTTPS portal that calls an HTTP engine.

**Implication.** Phase 0 should version the cache and document the deployment topology. Phase 4 should give Office its own manifest and service worker with precaching, update prompts, and offline fallbacks.

### 4.9 Security and privacy

| Threat | Current exposure | Required fix | Phase |
|---|---|---|---|
| Forged/expired tokens | JWT secret is random per call; all tokens fail, and a future "fix" could accidentally accept weak tokens | Configured secret, rotation plan, short access TTL, refresh rotation, tests | 0 |
| Unauthorized API access | Office router reads query param; no role dependency; GET is unauthenticated | `HTTPBearer`, `get_current_lecturer`, institution + ownership checks, 401/404 discipline | 0–1 |
| Cross-tenant access | No `institution_id`; ownership checks incomplete | Tenant column, scoped queries, tests with two institutions | 1 |
| Stored XSS | Slide JSON import + `dangerouslySetInnerHTML` | Schema validation, HTML sanitization, render text as text unless explicitly rich | 0 |
| Token theft via XSS | Portal token will be stored client-side; Office runs on the same origin | Strict CSP, sanitize all HTML, avoid `innerHTML`, short-lived tokens, consider BFF | 0–1 |
| Unauthenticated engine abuse | No auth, 25 MB uploads, 2 concurrent jobs | Internal token, queue, quotas, rate limits, size limits, sandbox | 2 |
| Malicious documents | LibreOffice macro risk mitigated by profile/security level, but sandbox not proven | Container isolation, non-root, no network, read-only FS, seccomp, virus scan optional | 2 |
| PII exposure | Attendance sheets contain names, IDs, signatures; stored unencrypted in browser | Encryption at rest, access control, retention/deletion, audit, privacy notice | 1–5 |
| Data loss | Silent quota failure, no backup | Loud errors, IndexedDB, server sync, export-all, restore | 0–1 |
| CSRF | Bearer tokens are not automatically sent, but cookie-based auth would be vulnerable | Keep bearer in memory/short-lived storage; if cookies, add SameSite + CSRF tokens | 1 |
| Abuse/DoS | No rate limits on API or engine | Per-user/IP limits, quotas, job caps, alerting | 1–2 |
| Supply chain | Frontend dependencies and LibreOffice extensions | Lockfiles, audit, minimal dependencies, signed images | ongoing |

**Privacy posture.** Agora Office should be designed for data minimization: store only what the workflow needs, let institutions configure retention, support export and deletion, and avoid sending document content to third-party AI services without explicit opt-in. For global deployment, the same controls must satisfy GDPR, NDPR, POPIA, LGPD, and institutional policies without code forks.

### 4.10 Quality, operations, and documentation

- **Tests are manual.** The Playwright scripts are useful but are not wired into CI. There are no unit tests for the formula engine, storage migrations, sanitization, sync, or repository contracts. The engine has 5 tests and no DOCX/PDF fixture corpus.
- **No CI/CD for Office.** `office:sync` is a manual local command. There is no build artifact version, no preview deployment, no smoke test after publish, and no rollback.
- **No observability.** Save failures, conversion failures, and sync conflicts are not measured. There is no Sentry/OpenTelemetry, no structured event log, and no dashboard.
- **No backup/restore.** Local documents have no backup; server documents have no retention or restore workflow.
- **Documentation drift.** `AGORA_OFFICE_SUMMARY.md` describes Tailwind and a bordeaux/gold design that no longer match the current custom CSS and sage/violet theme. README claims should be reconciled with code.
- **Release discipline.** There is no changelog, no migration runner evidence, no feature flag strategy, and no deprecation policy for document schema versions.

**Implication.** Phase 0 includes a small but real CI gate: typecheck, lint, unit tests for the formula/storage/sanitize modules, engine pytest, and a Playwright smoke test against the built app. This is cheap and prevents regressions while the roadmap adds depth.

---

## 5. Gap analysis: what "good enough" actually means

### 5.1 Capability comparison

| Capability | Microsoft Office | Agora today | Credible threshold | Phase |
|---|---|---|---|---|
| DOCX open/edit/export | Reference implementation | TipTap JSON; engine conversion; fake pagination | 95% of common lecturer files open with text, images, tables, and page breaks intact; export opens in Word without repair | 2 |
| XLSX open/edit/export | Reference implementation | Grid + ~42 formulas; native openpyxl export | Values, formulas, styles, merges, and common number formats survive; 10k-row file opens without freezing | 2 |
| PPTX open/edit/export | Reference implementation | Canvas + python-pptx | Text, images, shapes, notes, and basic layouts survive; PDF export is reliable | 2 |
| PDF export | Excellent | Engine or browser print | Consistent A4/Letter output with headers/footers and embedded fonts | 2 |
| Fonts and layout | Desktop text engine | Browser fonts; no metric-compatible pack | Common academic fonts render consistently; fallback metrics documented | 2 |
| Track changes/comments | Mature | None | Comments and suggestions for review workflows | 5 |
| Formulas | 400+ functions, arrays, lookups | ~42 functions, 5k range cap | Lookups, dates, cross-sheet refs, and 50k-cell ranges | 2–3 |
| Charts | Mature | App-native charts | Common chart types export as images or native charts | 2 |
| Real-time collaboration | Mature | None | Optional; not required for first credibility | 5+ |
| Offline editing | Desktop apps; web limited | LocalStorage, portal SW | Full editing offline, queued sync, visible status | 1/4 |
| Mobile editing | Good apps | Responsive but desktop-first | 390 px usable, no horizontal overflow, touch targets, on-screen keyboard | 4 |
| Sharing/permissions | Mature | Export files only | View-only links, course-scoped sharing, revocation | 5 |
| Version history | Mature | Version row on first insert only | Per-save versions, restore, retention | 1 |
| Auth/RBAC | Enterprise | UI gate only; broken API auth | API-enforced lecturer-only, tenant isolation, audit | 0–1 |
| Accessibility | Strong | Partial labels/focus styles | WCAG 2.2 AA for core flows | 4–5 |
| Internationalization | Strong | English-only strings, some `Intl` usage | Locale packs, RTL, localized formats | 5 |
| Templates | Extensive | A few app templates | Academic templates configurable by institution | 3 |
| Performance | Native | Untested on low-end devices | Budgets met on mid-range Android and 3G | 4 |

### 5.2 The five credibility gates

These are release gates, not aspirations. A phase does not ship if a gate regresses.

1. **Save gate.** Kill the browser mid-edit, reopen, and recover the last keystroke. Simulate quota exhaustion and verify a visible, actionable error. Verify server save failure never shows "Saved".
2. **Round-trip gate.** A fixture corpus of real DOCX/XLSX/PPTX/PDF files opens, edits, exports, and reopens without repair prompts or lost content. Fidelity is scored per file, not asserted globally.
3. **Workflow gate.** A lecturer can take a class roster, mark attendance offline for a full term, export a correct XLSX/PDF, and restore a previous version without leaving the app.
4. **Device gate.** The core flows work at 390×844 on a mid-range Android device with 3G throttling and 2 GB RAM headroom. No horizontal overflow, no blocking spinner, no engine requirement.
5. **Security gate.** A student token cannot read or write lecturer files; a second institution cannot read the first; a malicious slide JSON cannot execute script; the engine rejects unauthenticated jobs.

### 5.3 Where Agora can win — and where it should not fight

**Win on:**

- **The academic job.** Attendance, results, course outlines, handouts, lecture decks, and external-examiner packages are first-class workflows, not generic documents.
- **Offline tolerance.** Local-first editing with queued sync is better than a web app that dies with the network.
- **Data cost and speed.** A small, lazy-loaded app with no mandatory engine beats a heavy web suite on a metered connection.
- **Integration.** Courses, rosters, students, and attendance already exist in the portal. Office can use that graph; Microsoft cannot without heavy integration.
- **Simplicity.** A lecturer should not need a 40-tab ribbon to mark attendance or export a handout.
- **Institutional ownership.** Self-hostable API/engine, configurable retention, and predictable pricing matter to universities.

**Do not fight:**

- Pixel-perfect Word layout for complex theses and legal documents.
- Excel power features: pivot tables, Power Query, macros, 1M-row models.
- PowerPoint animation and master-slide complexity.
- The Microsoft ecosystem: Teams, OneDrive, Outlook, SharePoint, Entra ID.
- Real-time co-editing as the first differentiator.

**Positioning sentence:** "Agora Office is the fastest, safest way for a university to write course materials, mark attendance, prepare results, and share academic files — online or offline, on the devices staff and students already own." Not "Microsoft Office, but free."

---
## 6. Target architecture

### 6.1 Architecture principles

1. **Local-first editing, server-backed durability.** IndexedDB is the working copy. The API is a sync, backup, and sharing target, not a prerequisite for typing.
2. **One canonical model per editor.** Documents use ProseMirror JSON, sheets use the `SheetData` model, slides use the `SlidesData` model. HTML, CSV, XLSX, PPTX, and PDF are derived formats.
3. **Metadata separate from content.** Listing files must not download every document. Content and assets load on open.
4. **Assets are blobs, not data URLs.** Images live in IndexedDB and object storage, referenced by ID. This keeps JSON small and saves fast.
5. **Every write is versioned.** The server assigns a monotonically increasing version. Clients send `If-Match`; conflicts produce a conflict copy, never a silent overwrite.
6. **Security is server-side and tenant-scoped.** The UI gate is convenience. The API enforces role, institution, ownership, and quota.
7. **The engine is optional and asynchronous.** Editing and basic export never block on LibreOffice. High-fidelity conversion is a job with status, retries, and signed URLs.
8. **Global by configuration.** Locale, paper, currency, calendar, grading, and terminology come from institution/user settings, not branches in code.
9. **Small initial payload.** The dashboard ships first; each editor is a separate chunk; the engine is never bundled.
10. **Observable by default.** Every save, sync, conversion, and conflict emits a structured event with a correlation ID.

### 6.2 System diagram

```
┌──────────────────────────────────────────────────────────────────┐
│ Portal (Next.js)                                                  │
│  /office ──► full-screen embed ──► /office-app/index.html         │
│  auth: access token (httpOnly refresh cookie or memory)           │
└───────────────────────────────┬──────────────────────────────────┘
                                │ postMessage / query handoff
                                ▼
┌──────────────────────────────────────────────────────────────────┐
│ Agora Office (Vite/React, PWA)                                    │
│  Editors ──► document models ──► local DB (IndexedDB)             │
│     │                              ├── files (metadata)           │
│     │                              ├── contents (JSON)            │
│     │                              ├── assets (Blobs)             │
│     │                              ├── versions (cache)           │
│     │                              └── outbox (pending writes)    │
│     └──► sync engine ──► HTTPS API ──► PostgreSQL                 │
│     └──► engine client ──► HTTPS jobs ──► object storage          │
└──────────────────────────────────────────────────────────────────┘
                                │
                                ▼
┌──────────────────────────────────────────────────────────────────┐
│ Agora API (FastAPI)                                               │
│  auth/RBAC ──► office service ──► PostgreSQL (metadata/content)   │
│                     └──► object storage (assets/exports)          │
│                     └──► queue (Redis) ──► conversion workers     │
└──────────────────────────────────────────────────────────────────┘
                                │
                                ▼
┌──────────────────────────────────────────────────────────────────┐
│ Conversion workers (containers)                                   │
│  LibreOffice headless + fonts + openpyxl/python-pptx              │
│  sandbox: non-root, no egress, read-only FS, per-job profile      │
└──────────────────────────────────────────────────────────────────┘
```

### 6.3 Frontend modules

| Module | Responsibility | Key decisions |
|---|---|---|
| `src/lib/db.ts` | IndexedDB schema and access | Use `idb` (small, typed) or Dexie. Stores: `files`, `contents`, `assets`, `versions`, `outbox`, `prefs`. |
| `src/lib/sync.ts` | Outbox, retries, conflict handling, online/offline events | One in-flight write per file; exponential backoff with jitter; conflict copy on 409. |
| `src/lib/schema.ts` | Runtime validation and migrations | Zod (or Valibot) schemas for `OfficeFile`, `DocData`, `SheetData`, `SlidesData`; per-file `schemaVersion`. |
| `src/lib/sanitize.ts` | HTML sanitization | DOMPurify with a strict allowlist; never render imported slide titles/bodies as HTML. |
| `src/lib/config.ts` | Institution/user configuration | Locale, time zone, currency, paper defaults, term model, grading scale, feature flags. |
| `src/lib/i18n.ts` | Message catalogs and formatting | ICU messages; `Intl.DateTimeFormat`, `NumberFormat`, `Collator`; RTL-aware direction. |
| `src/lib/assets.ts` | Image ingestion | Downscale to configurable max dimensions, convert to WebP/JPEG, store Blob, generate thumbnails. |
| `src/lib/telemetry.ts` | Client events | Save failure, sync conflict, conversion failure, performance marks; no document content in events. |

**Document envelope.** Every file shares a metadata envelope, regardless of kind:

```ts
interface OfficeFileMeta {
  id: string
  institutionId: string
  ownerId: string
  kind: 'doc' | 'sheet' | 'slides'
  title: string
  locale: string
  schemaVersion: number
  version: number
  courseId?: string
  status: 'draft' | 'published' | 'archived'
  createdAt: string
  updatedAt: string
  deletedAt?: string
  checksum: string
}
```

Content is stored separately: `contents/{id}` holds the canonical JSON; `assets/{assetId}` holds blobs. The editor receives `{ meta, content }` and writes back only the content plus a content hash. This makes per-file sync and versioning possible.

**Editor boundaries.** Keep the editors as separate lazy chunks. Extract shared primitives (toolbar, dialogs, color picker, font picker, page setup) into `src/components/common/` so the three editors do not drift. Do not introduce a global state library unless the sync layer needs it; the current prop-driven structure is adequate and smaller.

### 6.4 Sync protocol

**Local write path.**

1. User edits. The editor updates in-memory state and writes a debounced snapshot to IndexedDB (target 750–1,500 ms; not every keystroke).
2. A record is added to `outbox` with `fileId`, `baseVersion`, `contentHash`, `attempts`, `nextAttemptAt`.
3. The sync engine picks the oldest eligible item, sends `PUT /api/v1/office/files/{id}` with `If-Match: <baseVersion>` and the content.
4. On `200`, store the new version and clear the outbox item.
5. On `409`, fetch the server copy, create a **conflict copy** locally (`Title (conflict 2026-... )`), keep the user's version as the active copy, and show a non-blocking notice with a compare/restore action.
6. On network failure, retry with backoff. On `401`, pause and request re-auth. On `413`/`422`, mark the item as failed and show an actionable error.
7. On `5xx`, retry with a cap; after the cap, keep the local copy and surface "Not synced" persistently.

**Server write path.**

- Validate token, role, institution, ownership, content type, schema version, and size.
- Compare `If-Match` with the current `version`. If stale, return `409` with the current metadata and a presigned URL or inline content for the conflict copy.
- Insert a new version row (snapshot or delta), update the document row, and return the new version and `ETag`.
- Version writes and document updates happen in one transaction.

**Deletes.** Use tombstones (`deleted_at`) and a retention window. A delete syncs as a tombstone; restore clears it. Hard delete is an admin/retention job, not a client action.

**Offline behavior.** The app remains fully editable offline. The status pill shows `Offline · saved locally`, `Syncing…`, `Synced`, or `N action(s) pending`. A manual "Retry now" action is always available. Do not block the editor on sync.

### 6.5 API design

Mount at `/api/v1/office`. All endpoints require `Authorization: Bearer <access_token>` except health. Use `HTTPBearer`/`OAuth2PasswordBearer`, `get_current_lecturer`, and an institution context dependency. Return `404` rather than `403` for resources the caller does not own, to avoid enumeration.

| Method | Path | Purpose | Notes |
|---|---|---|---|
| `GET` | `/files` | List metadata | Cursor pagination, `kind`, `course_id`, `status`, `updated_since`; never returns content |
| `POST` | `/files` | Create file | Body: kind, title, courseId?, locale, initial content; returns metadata + version |
| `GET` | `/files/{id}` | Read file | Returns metadata + content + asset manifest |
| `PUT` | `/files/{id}` | Update file | `If-Match` required; returns new version/ETag; 409 on conflict |
| `DELETE` | `/files/{id}` | Soft delete | Ownership check; returns tombstone |
| `POST` | `/files/{id}/restore` | Restore tombstone | Ownership check |
| `GET` | `/files/{id}/versions` | List versions | Metadata only; cursor pagination |
| `GET` | `/files/{id}/versions/{v}` | Read version | Returns content snapshot |
| `POST` | `/files/{id}/versions/{v}/restore` | Restore version | Creates a new version, does not rewrite history |
| `POST` | `/assets` | Upload asset | Multipart; returns asset ID, dimensions, checksum; size/type limits |
| `GET` | `/assets/{id}` | Download asset | Signed URL or streamed bytes; ownership via file linkage |
| `POST` | `/imports` | Start import job | Multipart DOCX/XLSX/PPTX/CSV/JSON; returns job ID |
| `GET` | `/jobs/{id}` | Job status | `queued`, `running`, `succeeded`, `failed`; progress; error code |
| `POST` | `/exports` | Start export job | `pdf`, `docx`, `xlsx`, `pptx`, `csv`; returns job ID |
| `GET` | `/health` | Service health | Public minimal; detailed capabilities admin-only |

**Error shape.** Use a consistent envelope:

```json
{ "error": { "code": "VERSION_CONFLICT", "message": "…", "details": { "currentVersion": 12 } } }
```

Codes: `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`, `VALIDATION_FAILED`, `VERSION_CONFLICT`, `PAYLOAD_TOO_LARGE`, `QUOTA_EXCEEDED`, `RATE_LIMITED`, `ENGINE_UNAVAILABLE`, `JOB_FAILED`.

**RBAC matrix.**

| Role | List own | Read own | Write own | Delete own | Read institution | Admin settings |
|---|---:|---:|---:|---:|---:|---:|
| Lecturer | ✅ | ✅ | ✅ | ✅ | ❌ | ❌ |
| Student | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Admin | ✅ | ✅ | ❌ | ✅ | ✅ | ✅ |
| Engine worker | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |

The current policy is lecturer-only. The schema includes `status` and `published_document_id` so a future student view-only path can be added without a migration, but no student endpoint ships until sharing/permissions are designed.

### 6.6 Data model

Replace the current mismatched tables with a coherent schema. Names can change; the invariants matter.

**`office_documents`**

| Column | Type | Notes |
|---|---|---|
| `id` | UUID PK | |
| `institution_id` | UUID FK | Tenant boundary; indexed |
| `owner_id` | UUID FK | Lecturer/user; indexed |
| `course_id` | UUID FK nullable | Optional course link |
| `kind` | enum/text | `doc`, `sheet`, `slides` |
| `title` | text | Length limit |
| `content` | JSONB | Canonical editor JSON; consider object storage for very large docs |
| `schema_version` | int | Editor schema version |
| `version` | int | Monotonic; starts at 1 |
| `status` | enum/text | `draft`, `published`, `archived` |
| `published_document_id` | UUID nullable | Future student view |
| `checksum` | text | Content hash for cache/conflict |
| `created_at`, `updated_at` | timestamptz | |
| `deleted_at` | timestamptz nullable | Soft delete |

**`office_document_versions`**

| Column | Type | Notes |
|---|---|---|
| `id` | UUID PK | |
| `document_id` | UUID FK | Cascade |
| `version` | int | Unique with document |
| `content` | JSONB | Snapshot (or object key for large content) |
| `checksum` | text | |
| `author_id` | UUID FK | Who saved |
| `reason` | text | `autosave`, `manual`, `restore`, `import` |
| `created_at` | timestamptz | |

**`office_assets`**: `id`, `institution_id`, `owner_id`, `document_id` (nullable until attached), `mime`, `bytes`, `width`, `height`, `checksum`, `object_key`, `created_at`.

**`office_jobs`**: `id`, `institution_id`, `owner_id`, `document_id`, `type`, `status`, `input_key`, `output_key`, `error_code`, `attempts`, `created_at`, `started_at`, `finished_at`, `expires_at`.

**Migration strategy.** Ship a new migration rather than editing `0001_init.sql`. Backfill `institution_id` from the lecturer's institution (or a configured default for single-tenant pilots). Keep old columns until the new router is live, then drop them in a later migration. Add indexes on `(institution_id, owner_id, updated_at)` and `(document_id, version)`.

### 6.7 Conversion engine as a job service

**API.** `POST /jobs` (multipart or JSON with object key), `GET /jobs/{id}`, `DELETE /jobs/{id}` (cancel), `GET /health`. All require an internal `X-Engine-Token` or mTLS; the public API never exposes the engine directly.

**Queue.** Redis + RQ/Celery/Dramatiq, or a managed queue. Workers pull jobs, download input from object storage, convert in a temp directory, upload output, and update job status. The API returns a job ID immediately; the client polls with backoff or receives a webhook.

**Sandbox.** Run as non-root, read-only root filesystem, no network egress except object storage, per-job LibreOffice profile, `--headless --norestore --nolockcheck`, macro security level 3, CPU/memory/time limits, and a seccomp/AppArmor profile. Scan uploads for malware if the deployment permits it. Never execute macros.

**Caching.** Key by `(input_checksum, target_format, options, engine_version, font_pack_version)`. Store outputs in object storage with a TTL. This turns repeated textbook/handout conversions into near-instant downloads.

**Fonts.** Install a metric-compatible pack (Liberation Sans/Serif, Carlito/Caladea, Noto fonts for broad script coverage). Record the font pack version in job metadata so output is reproducible. Do not assume the user's device has Calibri or Times New Roman.

**Limits and scaling.** Start with 100 MB configurable uploads, 120 s timeout, and concurrency based on worker memory (LibreOffice can use 300–800 MB per job). Autoscale workers on queue depth. Expose queue depth and p95 conversion time.

**Browser fallback tier.** Not every export needs the engine. Implement:
- **Tier 0 (offline):** CSV, HTML, JSON, print-to-PDF via the browser, PNG/JPEG export of slides.
- **Tier 1 (engine):** DOCX, XLSX, PPTX, ODF, high-fidelity PDF.
This keeps the product useful when the engine is unreachable and reduces engine load.

### 6.8 Deployment topology

| Component | Recommended host | Notes |
|---|---|---|
| Portal + Office static | Vercel or Cloudflare Pages | Same origin for `/office`; immutable asset hashes; SW versioned per build |
| API | Fly.io, Render, Railway, or a VPS | HTTPS, autoscaling, health checks; not on Vercel serverless for long jobs |
| PostgreSQL | Neon, Supabase, RDS, or managed Postgres | Backups, PITR, connection pooling |
| Redis/queue | Upstash, Redis Cloud, or managed Redis | Job queue and rate limits |
| Object storage | Cloudflare R2, Backblaze B2, S3 | Assets, imports, exports; lifecycle rules |
| Engine workers | Container host with 2–4 GB RAM per worker | LibreOffice + fonts; scale on queue depth |
| CDN/WAF | Cloudflare | Cache static assets, rate limit, bot protection |

**Environment variables.** `VITE_API_URL`, `VITE_ENGINE_URL` (only if the browser calls jobs directly; prefer API-proxied jobs), `DATABASE_URL`, `JWT_SECRET`, `JWT_REFRESH_SECRET`, `ENGINE_TOKEN`, `S3_*`, `REDIS_URL`, `CORS_ORIGINS`, `MAX_UPLOAD_MB`, `CONVERT_TIMEOUT`, `SENTRY_DSN`.

**Vercel caveat.** Vercel is fine for the portal and static Office build. It is not a good host for LibreOffice workers or long-running conversion jobs. Keep the engine on a container host and call it from the API, not from the browser, so the engine token and object storage credentials never reach the client.

### 6.9 PWA and offline strategy

- **Manifest.** Name, short name, icons (192/512/maskable), theme/background colors, `display: standalone`, start URL `/office-app/`.
- **Service worker.** Version the cache with the build hash. Precache the app shell, dashboard chunk, and critical CSS; runtime-cache editor chunks and fonts; never cache API responses with user data.
- **Navigation.** Network-first for navigations with an offline fallback; stale-while-revalidate for hashed static assets; cache-first only for immutable assets.
- **Updates.** Detect a new service worker, show "A new version is ready — reload", and avoid activating mid-edit without warning.
- **Storage.** Request persistent storage; show usage; warn before quota is reached; offer export-all and cleanup of old versions/assets.
- **Background sync.** Use the Background Sync API where available; otherwise retry on `online` and on app focus. Never rely on background sync for correctness.
- **Offline first-run.** A user who has never loaded the editor cannot edit offline. Precache the dashboard and document editor shell; lazy-load sheets/slides on first use and show a clear "available offline after first open" state.

### 6.10 Internationalization, accessibility, and institutional configuration

**Internationalization.**

- Externalize all user-facing strings into locale catalogs. Start with English, then add locales based on demand; do not machine-translate legal or academic terms without review.
- Use `Intl` for dates, times, numbers, currencies, plurals, and sorting. Store timestamps in UTC; render in the user's time zone.
- Use CSS logical properties (`margin-inline`, `padding-block`, `inset-inline-start`) and `dir="auto"` for mixed-direction text. Test Arabic/Hebrew RTL layouts before claiming support.
- Support A4, Letter, Legal, and custom paper; store margins in millimetres and convert for display.
- Do not assume first-name/last-name order, address formats, phone formats, or academic titles.

**Accessibility.**

- Keyboard access for every toolbar action; visible focus; skip links; labelled inputs; `aria-live` for save/sync status.
- Color contrast in light and dark themes; do not rely on color alone for attendance/risk states.
- Screen-reader-friendly grid semantics; announce cell edits and selection changes.
- Reduced-motion support; no essential animation.
- Target WCAG 2.2 AA for core flows, with an audit before Phase 5 exit.

**Institutional configuration.**

```ts
interface InstitutionConfig {
  id: string
  name: string
  locale: string
  timeZone: string
  currency: string
  paperDefault: 'A4' | 'Letter' | 'Legal' | { widthMm: number; heightMm: number }
  termModel: 'semester' | 'trimester' | 'quarter' | 'custom'
  weeksPerTerm: number
  gradingScales: GradeScale[]
  attendanceRules: { lateAfterMinutes?: number; requiredPercent?: number }
  retentionDays: number
  features: Record<string, boolean>
}
```

This config is fetched once and cached; it is not hardcoded in the bundle. A university can change its grading scale or term length without a code deployment.

### 6.11 Observability and security operations

- **Frontend:** Sentry (or GlitchTip) for errors; Web Vitals; custom events for save failure, sync conflict, conversion failure, offline session, and editor open time. Never send document content or PII.
- **Backend:** structured JSON logs with request ID, user ID (hashed where appropriate), institution ID, route, status, latency; OpenTelemetry traces for API → queue → worker.
- **Metrics:** save success rate, sync conflict rate, p95 save latency, conversion success by format, queue depth, p95 conversion time, 4xx/5xx rates, storage quota usage.
- **Alerts:** save failure spike, conversion failure spike, queue backlog, database connections, disk/object storage errors, auth failure spike.
- **Security operations:** dependency scanning, container image scanning, secret rotation, backup restore drills, access reviews, incident runbook.

---
## 7. Phased roadmap

The sequence is deliberate. Phase 0 removes the defects that make every later feature untrustworthy. Phase 1 makes persistence durable. Phase 2 improves fidelity. Phase 3 builds the academic workflows that differentiate the product. Phase 4 makes it fast on real devices and networks. Phase 5 makes it institutional. Phase 6 is differentiation, not foundation.

Effort assumes one developer working part-time with AI assistance, existing code, and no dedicated designer/QA. Ranges are estimates, not commitments.

### Phase 0 — Stabilize, secure, and tell the truth (1–2 weeks)

**Goal:** A lecturer can use the current app without silent data loss or a security hole, and the backend can actually start.

**Backend and auth**

- Replace the random JWT secret with `JWT_SECRET` from configuration; fail fast at startup if missing or weak. Fix `make_access_token`, `decode_access_token`, `make_refresh_token_family`, and `refresh_token_valid` to use the configured secrets. Add unit tests for sign/verify, expiry, wrong secret, and refresh rotation.
- Fix `router.py:15`: import `settings` from `app.core.config`, not `Settings` from `app.core.security`. Add an import smoke test for `app.api.v1`.
- Replace the `authorization` query parameter with `HTTPBearer`/`OAuth2PasswordBearer` and the existing `get_current_lecturer` dependency. Never accept tokens in URLs.
- Align the router with the model and migration: `lecturer_id`, `template`, `status`, `published_document_id`; include required columns on insert. Or, if the router's fields are preferred, write a new migration and update the model. Pick one source of truth and delete the other.
- Add Pydantic request/response schemas. Enforce `kind`, title length, content size, and allowed status transitions.
- Add ownership checks to GET/PUT/DELETE. Return `404` for other users' files. Add a two-user test.
- Fix the API contract: `GET /files` returns `{ files }`; `PUT /files/{id}` accepts one file; add `GET /files/{id}`. Keep a temporary compatibility shim only if needed.
- Stop writing versions only on first insert; write a version on every successful update.

**Frontend**

- Sanitize slide JSON import with a runtime schema and DOMPurify; render title/body as text unless a deliberate rich-text field is supported. Remove `dangerouslySetInnerHTML` from `SlidesEditor.tsx` or gate it behind sanitized HTML.
- Make `saveFiles` return a result or throw. Propagate failure to `App.tsx`; never show `saved` when persistence failed. Add a visible "Storage full — export or delete files" state with an export action.
- Add a build stamp (commit hash + build time) to the dashboard footer and a console log. This makes stale-cache reports diagnosable.
- Version the portal service worker cache by build hash or `office:sync` timestamp; ensure `office:sync` updates the cache name or asset manifest.
- Reconcile README/summary claims with the actual code (Tailwind, theme, engine requirements).

**Engine and deployment**

- Bind to localhost by default; require an explicit `HOST` to expose it.
- Replace permissive CORS with an allowlist from `CORS_ORIGINS`; document that production must use HTTPS.
- Add a minimal shared-secret header (`X-Engine-Token`) even in Phase 0; reject requests without it when configured.
- Document the Vercel topology: static UI on Vercel, API and engine elsewhere.

**Quality gate**

- Add CI: frontend typecheck, lint, unit tests for formula/storage/sanitize, backend import + auth tests, engine pytest, and a Playwright smoke test against the production build.
- Add a `docs/` note with the exact commands to run the stack locally.

**Exit criteria**

- `app.api.v1` imports successfully.
- A valid token authenticates; an invalid token returns 401.
- A second lecturer cannot read, update, or delete the first lecturer's file.
- `GET/PUT/DELETE` match the repository contract in an integration test.
- Quota exhaustion shows an error and does not report "Saved".
- A malicious slide JSON payload does not execute script.
- CI is green on a clean checkout.

**Do not** start Phase 1 until these pass. Building sync on broken auth and a mismatched schema wastes more time than it saves.

### Phase 1 — Trustworthy local-first persistence (3–4 weeks)

**Goal:** Documents survive crashes, quota pressure, offline periods, and multi-device conflicts.

**Frontend**

- Introduce IndexedDB (`idb` or Dexie) with stores for `files`, `contents`, `assets`, `versions`, `outbox`, and `prefs`.
- Split metadata from content. The dashboard loads metadata only; opening a file loads its content and asset manifest.
- Store images and slide backgrounds as Blobs, not data URLs. Downscale to configurable limits, generate thumbnails, and garbage-collect unreferenced assets.
- Implement schema versioning per file and a migration runner. Keep the existing v2 localStorage migration as a one-time import into IndexedDB.
- Build the outbox sync engine: debounce, one in-flight write per file, exponential backoff, `online`/`offline` events, manual retry, and a persistent status pill.
- Implement conflict handling: on `409`, keep the local copy as a conflict copy and show a compare/restore action. Never silently overwrite.
- Add trash/restore, export-all (JSON + files), import-backup, and a storage usage panel.
- Request persistent storage; warn at 80% quota; offer cleanup of old versions and unused assets.

**Backend**

- Implement the Phase 6.5 endpoints for files, versions, and assets with `If-Match` and tenant/ownership checks.
- Add `institution_id` to office tables and scope every query. Backfill for single-tenant pilots.
- Add cursor pagination and `updated_since` for efficient sync.
- Add quotas (file count, bytes per user/institution) and rate limits.
- Add audit events for create/update/delete/restore/export.
- Add OpenAPI contract tests and a generated TypeScript client (or shared types) so the frontend and backend cannot drift silently.

**Portal dependency**

- Wire real portal authentication. Pass a short-lived access token to the Office app via `postMessage` after origin validation, not a query string. Keep refresh tokens out of the Office iframe. If the portal remains demo-only, keep Office in local mode and label it clearly; do not pretend sync is secure.

**Exit criteria**

- Kill the browser during an edit; reopen; the last content is present.
- Edit offline for 10 minutes; reconnect; changes sync without duplication.
- Simulate a 409; a conflict copy is created and the original is not lost.
- Restore a previous version and verify content and metadata.
- Two users in two institutions cannot see each other's files.
- Export-all produces a restorable backup.

### Phase 2 — Fidelity that matters (6–8 weeks)

**Goal:** Real academic files round-trip well enough that users stop keeping a parallel copy in Word/Excel/PowerPoint.

**Fixture corpus first**

- Collect 50–100 real files with permission: DOCX course outlines, lecture notes, exam papers; XLSX attendance/results; PPTX lecture decks; PDFs from Word, LibreOffice, Google Docs, WPS, and mobile Office. Anonymize PII.
- Classify each by features: tables, images, headers/footers, footnotes, tracked changes, comments, formulas, charts, merged cells, conditional formatting, slide masters, notes, fonts.
- Define a fidelity score per file (text, layout, images, tables, formulas, styles) and a pass threshold. Do not claim "DOCX support" without a score.

**Documents**

- Replace fake pagination with measured pagination: compute content height against page height and margins using a consistent font metric strategy; reflow on zoom/font change. For final output, use the engine (LibreOffice) as the authority.
- Implement real headers/footers with first-page/odd-even options, page numbers, and section breaks.
- Improve tables (column widths, borders, shading, header rows, page-break behavior), images (wrap, crop, alt text, compression), and lists (multilevel numbering).
- Add footnotes/endnotes and a table of contents generated from headings.
- Add a font strategy: bundle metric-compatible fonts for editing/export, document substitutions, and warn when a font is unavailable.
- Harden DOCX import/export with the engine; add round-trip tests for the fixture corpus.
- Keep browser print-to-PDF as a fallback with the same page settings.

**Spreadsheets**

- Expand the formula engine: date/time functions, `VLOOKUP`/`HLOOKUP`/`INDEX`/`MATCH`/`XLOOKUP` (where feasible), `IFERROR`, `COUNTIFS`/`SUMIFS`/`AVERAGEIFS`, text functions, and cross-sheet references.
- Remove the 5,000-cell hard cap or replace it with a configurable budget and chunked evaluation. Add a 50k-cell benchmark.
- Add number/date/currency formats driven by locale; preserve them on XLSX export.
- Improve XLSX import/export fidelity: styles, merges, column widths, freeze panes, conditional formatting, data validation, and common charts.
- Add CSV import options (delimiter, encoding, header row) for global use.
- Add a "large sheet" mode: virtualization, frozen headers, and background calculation.

**Slides**

- Replace `dangerouslySetInnerHTML` with structured rich text or sanitized HTML. Validate imported slides against a schema.
- Add master/layout templates, text autofit, alignment guides, z-order, grouping, and speaker notes export.
- Improve PPTX import/export for text boxes, images, shapes, notes, and basic layouts. Accept that complex animations/effects will not round-trip; say so.
- Add PDF export and PNG-per-slide export for sharing.

**Engine**

- Convert to the job service described in 6.7: auth, queue, object storage, status, cancellation, caching, metrics, sandbox.
- Add a font pack and record its version in job metadata.
- Add DOCX/PDF fixtures and round-trip tests; add load tests for concurrent jobs.

**Exit criteria**

- ≥90% of the fixture corpus opens with no missing text or images.
- ≥80% exports open in Word/Excel/PowerPoint without repair prompts.
- A 50k-cell sheet remains usable; a 100-page document scrolls without freezing.
- PDF output matches the editor's page settings and embeds fonts.
- The engine rejects unauthenticated jobs and survives a worker restart without losing queued work.

### Phase 3 — Academic workflows that beat generic Office (4–6 weeks)

**Goal:** The reason to choose Agora is not "free Word"; it is "attendance and results take minutes, not hours."

**Attendance**

- End-to-end flow: select course → import/sync roster → choose date/week → mark present/absent/late/excused → add note → save offline → sync → summarize → export.
- Support large classes (500+), search/filter, bulk mark, keyboard shortcuts, and a "mark remaining present" action with confirmation.
- Configurable rules: week labels, late thresholds, required attendance percentage, excused absences, and institution-specific statuses.
- Validate roster identity (student ID, name, email) and handle duplicates/withdrawals without deleting history.
- Summaries per student, per week, and per course; export XLSX and PDF with institution branding.
- Sync to the portal's attendance model when available; keep a local export as the source of truth if sync fails.
- Privacy: restrict access to the course lecturer and authorized admins; audit views/exports.

**Results and grade books**

- Configurable grade scales (percentage, letter, 4.0/5.0/7.0, GPA/CGPA/WAM/ECTS, custom).
- Assessment columns with weights, drop-lowest rules, moderation, and rounded/raw scores.
- Validation for missing/out-of-range scores; export XLSX/PDF; import from CSV/XLSX.
- Do not hardcode country-specific formulas; ship templates and let institutions define scales.

**Course materials and handouts**

- Templates: course outline, lecture notes, handout, exam paper, cover page, letter, memo, lab report.
- Institution branding: logo, colors, header/footer, fonts, paper size.
- One-click "export handout" (slides → PDF with N slides per page) and "export course pack" (multiple documents → one PDF).
- Print-friendly CSS for A4/Letter and consistent margins.

**Global configuration**

- Institution config UI/API for locale, time zone, currency, term model, weeks, grading scales, attendance rules, paper default, retention, and feature flags.
- Locale packs for UI strings; start with English and add based on pilot demand.
- No hardcoded `NGN`, `CGPA`, `matric`, `15 weeks`, or `A4` in core logic.

**Exit criteria**

- A lecturer can mark a 300-student class offline for a full term and export a correct XLSX/PDF.
- A results sheet with a custom grade scale calculates correctly and exports without repair.
- Templates render correctly in A4 and Letter, light and dark UI.
- A second institution can configure different terms/grading without code changes.

### Phase 4 — Fast everywhere: mobile, PWA, low-data (4–6 weeks)

**Goal:** The product is usable on the devices and networks most users actually have.

**Performance**

- Set budgets: initial JS ≤ 200 KB gzipped for the dashboard; editor chunk ≤ 350 KB; CSS ≤ 60 KB; no mandatory font download; LCP < 2.5 s on mid-range Android over 3G after cache.
- Virtualize the spreadsheet grid and large document outlines; lazy-render slides off-screen; avoid re-rendering the whole workspace on each keystroke.
- Compress images on ingest; use responsive thumbnails; never store full-resolution data URLs in JSON.
- Add a data-saver mode: lower image quality, no background images, defer non-critical assets.
- Measure with real devices and Chrome DevTools throttling; publish a performance report per release.

**Mobile UX**

- 390×844 baseline; no horizontal overflow; touch targets ≥ 44 px; on-screen keyboard handling; bottom sheets instead of desktop popovers.
- Mobile-specific toolbars: essential actions first, overflow menu for the rest.
- Spreadsheet: frozen headers, pinch/zoom, cell selection handles, formula bar that does not cover the grid.
- Document: readable page width, zoom, and a clear edit/preview toggle.
- Slides: swipe between slides, tap-to-edit, presenter mode on phone/tablet.

**PWA**

- Office manifest and service worker with build-hash cache, precache shell, runtime cache for editor chunks, offline fallback, and update prompt.
- First-run offline messaging: "Open once online to make this editor available offline."
- Background sync where supported; retry on focus/online otherwise.
- Persistent storage request and quota UX.

**Exit criteria**

- Core flows pass at 390×844 with no horizontal scroll.
- First edit is possible within 3 s on a mid-range Android device over throttled 3G after the app shell is cached.
- Offline editing and queued sync work for documents, sheets, and slides.
- A new build triggers an update prompt; users cannot silently stay on a stale build.

### Phase 5 — Institutional readiness (8–12 weeks)

**Goal:** A university can deploy, govern, and support Agora Office without the developer manually operating it.

**Sharing and permissions**

- View-only published documents for students, scoped to course/institution, with revocation and expiry.
- Share links with optional passcode and download disabled; audit access.
- Comments and review suggestions (not necessarily real-time).
- Version history UI with restore, compare, and retention.

**Administration**

- Institution admin console: users, roles, quotas, storage usage, retention, feature flags, audit log, export/deletion requests.
- SSO/OIDC integration (Google Workspace, Microsoft Entra ID, institutional IdP); SCIM optional.
- Backup/restore drills; documented RPO/RTO; tenant-level export.
- Rate limits, abuse detection, and support tooling.

**Compliance and accessibility**

- GDPR/NDPR/POPIA/LGPD-aligned privacy notice, consent where required, data processing agreement template, retention/deletion controls.
- WCAG 2.2 AA audit for core flows; fix keyboard, focus, contrast, and screen-reader issues.
- Localization framework hardened; add at least one non-English locale and one RTL smoke test.
- Security review: threat model, dependency scan, penetration test for auth/tenant isolation/XSS.

**Operations**

- CI/CD with preview environments, migrations, smoke tests, and rollback.
- Observability dashboards and alerts; incident runbook; status page.
- Cost monitoring per institution; engine queue and storage budgets.

**Exit criteria**

- A student can view a published handout but cannot access the editor or API.
- An admin can audit and revoke access; a deleted document is recoverable within retention.
- SSO login works end-to-end; role mapping is correct.
- Accessibility and security audits have no open critical/high findings.
- A restore drill recovers a tenant's data within the documented RTO.

### Phase 6 — Differentiation (ongoing)

**Goal:** Features generic Office clones do not have, built on the academic graph and local-first architecture.

- **AI assistance with guardrails.** Outline generation, summarization, translation, rubric drafting, and formula explanations. Opt-in per institution, cost caps, no training on user content, clear data-flow disclosure, and offline degradation.
- **Course-aware templates.** Pull course code/title/outline from the portal; generate a syllabus, attendance sheet, or grade book in one click.
- **Offline collaboration.** Conflict-free local drafts with async merge, or CRDT-based co-editing once the sync layer is mature.
- **Integrations.** LMS (Moodle/Canvas), Google Drive/OneDrive import/export, calendar, email handoff, and institutional storage.
- **Analytics for lecturers.** Attendance trends, at-risk students (configurable, explainable), and exportable reports — with privacy safeguards.
- **Template marketplace.** Institution-approved templates, versioned and localized.
- **Accessibility and language expansion.** More locales, RTL, and region-specific academic formats.

**Exit criteria.** Each Phase 6 item ships behind a feature flag, with a privacy review, a cost model, and a measurable user outcome. Do not let differentiation work destabilize the core editors.

### Phase summary

| Phase | Duration | Primary outcome | Hard dependency |
|---|---:|---|---|
| 0 | 1–2 weeks | Safe, importable, honest app | None |
| 1 | 3–4 weeks | Durable local-first sync | Phase 0 auth/contract |
| 2 | 6–8 weeks | Credible DOCX/XLSX/PPTX/PDF fidelity | Phase 1 persistence + engine jobs |
| 3 | 4–6 weeks | Academic workflows worth switching for | Phase 2 export fidelity |
| 4 | 4–6 weeks | Fast on low-end mobile and weak networks | Phase 1 sync + Phase 2 editors |
| 5 | 8–12 weeks | Institutional deployment and governance | Phase 1 tenancy + Phase 4 PWA |
| 6 | ongoing | Differentiation | Stable core |

**Total:** roughly 26–38 working weeks (6–9 months) for a solo developer, assuming part-time focus and no major scope changes. Phase 0 and Phase 1 are the highest-leverage work; do not skip them to chase DOCX fidelity.

---
## 8. Work breakdown by source file

Use this table to scope pull requests. Each row is a unit of work, not a mandate to rewrite the file.

| File / area | Current role | Planned change | Phase | Risk |
|---|---|---|---|---|
| `src/App.tsx` | File lifecycle, import routing, autosave, engine health | Replace whole-workspace save with per-file sync; schema validation; remove unsafe JSON import; build stamp; offline status | 0–1 | High: central state, easy to regress |
| `src/components/Dashboard.tsx` | File list, create/import, engine status | Metadata-only list; sync status per file; storage usage; conflict/trash views; i18n strings | 0–4 | Medium |
| `src/components/documents/DocEditor.tsx` | TipTap editor, page settings, export | Measured pagination; headers/footers; tables/images; font strategy; print/PDF; version restore | 2 | High: layout complexity |
| `documents/editor/config.ts` | TipTap extension config | Add tables, footnotes, TOC, comments hooks; keep schema versioned | 2/5 | Medium |
| `documents/editor/doc-json.ts` | JSON traversal/counting | Add layout measurement, heading anchors, schema validation | 2 | Low |
| `src/components/sheets/SheetEditor.tsx` | Grid, formulas, charts, filters, export | Virtualization; large-sheet mode; formula expansion; locale formats; attendance workflow; XLSX fidelity | 2–4 | High: performance and correctness |
| `src/lib/formula.ts` | Custom formula engine | Dates, lookups, cross-sheet refs, `IFERROR`, `COUNTIFS`/`SUMIFS`; remove hard 5k cap; tests | 2 | High: correctness |
| `src/components/slides/SlidesEditor.tsx` | Slide canvas, presenter, PPTX/JSON | Remove `dangerouslySetInnerHTML`; schema validation; masters/autofit; PPTX/PDF fidelity | 0/2 | High: XSS + layout |
| `src/lib/storage.ts` | localStorage schema v2 | IndexedDB migration; assets; versions; quota errors; backup/restore | 1 | High: data migration |
| `src/lib/repository.ts` | Local/API seam | Per-file contract; `If-Match`; versions; conflict handling; typed client | 0–1 | High: contract drift |
| `src/lib/engine.ts` | Engine client | Job API; polling/backoff; progress; cancellation; signed URLs; fallback tiers | 2 | Medium |
| `src/lib/fonts.ts` | Font groups/stacks | Metric-compatible pack; substitution warnings; locale coverage | 2 | Medium |
| `src/types.ts` | Shared types | Metadata/content split; schema versions; institution/locale fields | 1 | Medium |
| `src/index.css` | Design system, print, responsive | Mobile editor layouts; logical properties; RTL; dark/light contrast; print packs | 2/4/5 | Medium |
| `office-engine/app.py` | FastAPI conversions | Auth, queue, jobs, object storage, cache, sandbox, metrics, fonts | 2 | High: ops/security |
| `office-engine/tests/` | 5 pytest cases | Fixture corpus, DOCX/PDF, round-trip, load, auth, sandbox tests | 0–2 | Medium |
| `backend/app/modules/office/router.py` | Broken office API | Typed endpoints, header auth, ownership, versions, tenancy, quotas | 0–1 | High: security |
| `backend/app/models.py` | Office tables | Align with router; add institution, version, assets, jobs, soft delete | 0–1 | High: migrations |
| `backend/app/core/security.py` | JWT helpers | Configured secrets, rotation, tests | 0 | Critical |
| `backend/app/api/deps.py` | Auth dependencies | Use `get_current_lecturer`; institution context; rate limits | 0–1 | High |
| `backend/db/migrations/` | Initial schema | New migration, backfill, indexes, constraints | 0–1 | High |
| `agora/src/app/office/page.tsx` | Portal embed/gate | Token handoff via `postMessage`; origin validation; role refresh | 1 | High: cross-origin auth |
| `agora/public/sw.js` | Portal service worker | Build-hash cache; Office asset strategy; update prompt | 0/4 | Medium |
| `agora/frontend/scripts/sync-office.mjs` | Build/publish Office | Build stamp; cache busting; smoke test; rollback artifact | 0 | Medium |
| `playtest*.cjs` | Manual E2E | Convert to CI Playwright specs; offline, quota, conflict, RBAC, mobile | 0–4 | Medium |

**PR strategy.** Keep changes small and reversible. Phase 0 security fixes should be separate PRs from schema changes. Phase 1 persistence should land behind a feature flag (`VITE_OFFICE_SYNC`) so local mode remains usable while the API is stabilized. Phase 2 fidelity work should be driven by fixture failures, not by a feature checklist.

---

## 9. Testing and quality strategy

### 9.1 Test pyramid

| Layer | What to test | Tools | Gate |
|---|---|---|---|
| Unit | Formula evaluation, schema validation, sanitization, storage migrations, date/locale formatting, conflict resolution | Vitest | Every PR |
| Contract | API request/response shapes, auth errors, `If-Match`, pagination, error codes | Pytest + generated client/OpenAPI | Every PR |
| Integration | Repository ↔ API, IndexedDB ↔ sync, engine job lifecycle, object storage | Vitest + Pytest + Testcontainers (or local services) | Every merge |
| E2E | Create/edit/save/reopen, import/export, attendance, offline/online, conflict, RBAC, mobile | Playwright | Every merge + nightly |
| Fidelity | DOCX/XLSX/PPTX/PDF fixture corpus round-trip and visual/text diff | Pytest + LibreOffice + custom scorers | Nightly + release |
| Performance | Bundle size, TTI, editor open, 50k-cell sheet, 100-page doc, memory | Lighthouse CI + Playwright traces | Release |
| Security | Auth matrix, tenant isolation, XSS payloads, upload fuzzing, engine auth, dependency scan | Pytest + OWASP ZAP + `npm audit`/`pip-audit` | Release |
| Accessibility | Keyboard, focus, labels, contrast, screen-reader smoke | axe-core + manual | Phase 4/5 |
| i18n | Pseudo-locale, RTL layout, date/number/currency formats, pluralization | Playwright + visual snapshots | Phase 5 |
| Chaos | Offline mid-save, quota full, worker kill, DB restart, stale token, clock skew | Playwright + fault injection | Phase 1/2 |

### 9.2 Fidelity corpus and scoring

Create `office-engine/tests/fixtures/` with subfolders per format and a manifest:

```json
{
  "file": "course-outline.docx",
  "source": "Word 365",
  "features": ["tables", "images", "headers", "page-numbers"],
  "expected": { "text": true, "images": 3, "tables": 2, "pages": 4 }
}
```

Score each round trip on:

- **Text:** all paragraphs present, no mojibake, correct order.
- **Structure:** headings, lists, tables, page breaks, sections.
- **Visual:** images present and positioned acceptably; fonts substituted predictably.
- **Data:** formulas, values, number formats, merges, conditional formats.
- **Interop:** output opens in Word/Excel/PowerPoint/LibreOffice without repair.

Do not average away a catastrophic failure. A file that loses all tables fails, even if its text score is high. Publish the corpus score in the release notes.

### 9.3 CI gates

1. Typecheck and lint.
2. Unit tests with coverage thresholds for `formula.ts`, `storage.ts`, `sanitize.ts`, and sync logic.
3. Backend import smoke test and auth/RBAC tests.
4. Engine pytest.
5. Playwright smoke: dashboard → create doc → edit → save → reopen → export CSV/print.
6. Build-size budget check.
7. Dependency audit (non-blocking for low-severity, blocking for critical/high).
8. Migration test on a fresh database and on a copy of the previous schema.

### 9.4 Manual device and network matrix

| Device/network | Why | Checks |
|---|---|---|
| Android mid-range (4 GB RAM), Chrome | Primary student/lecturer phone | 390×844, touch, keyboard, offline, 3G throttling |
| Android low-end (2 GB RAM), Chrome/Opera | Real affordability floor | Editor open, sheet scroll, memory warnings |
| Windows laptop (4–8 GB), Edge/Chrome | Lecturer primary device | DOCX/XLSX/PPTX round-trip, print, engine |
| iPhone Safari | Global reach | Safe areas, file picker, PDF preview |
| Tablet | Classroom use | Presenter mode, split view, touch targets |
| 3G / slow 4G / offline | Data cost and reliability | First load, cache, sync, retry |
| Screen reader + keyboard | Accessibility | Core flows, labels, focus order |

### 9.5 Release checklist

- [ ] Version and build stamp visible.
- [ ] Migrations applied and reversible/backed up.
- [ ] CI green; no critical/high security findings.
- [ ] Fidelity corpus score meets the phase threshold.
- [ ] Performance budgets met.
- [ ] Offline/online and conflict tests pass.
- [ ] RBAC matrix tested with at least two roles and two institutions.
- [ ] Backup restore drill passed.
- [ ] Rollback plan and previous artifact available.
- [ ] Changelog and user-facing notes published.
- [ ] Monitoring/alerts active for the new surface.

---

## 10. Risks and mitigations

| Risk | Likelihood | Impact | Mitigation | Early warning |
|---|---|---|---|---|
| Fidelity rabbit hole consumes the roadmap | High | High | Fixture-driven scope; publish scores; timebox Phase 2; refuse unsupported features explicitly | Phase 2 slips while corpus score stalls |
| Engine operations/cost overwhelm a solo developer | High | High | Managed queue/object storage; autoscale to zero; cache aggressively; browser fallbacks | Queue backlog, worker OOM, rising bill |
| Auth/security defect reaches production | Medium | Critical | Phase 0 fixes, tests, external review, CSP, least privilege | Failed auth tests, audit findings |
| Silent data loss destroys trust | Medium | Critical | Loud save errors, IndexedDB, versions, backups, chaos tests | Quota errors, conflict reports |
| Portal auth remains demo-only | High | High | Treat as a cross-project dependency; local mode labeled clearly; token handoff designed before Phase 1 exit | No real token in Office |
| Scope creep into full Office parity | High | High | Non-goals section; phase gates; "good enough" thresholds | Feature list grows faster than corpus score |
| LibreOffice upgrade breaks conversions | Medium | Medium | Pin image/version; fixture regression tests; staged rollout | Conversion failures after upgrade |
| Vercel/serverless limits | Medium | Medium | Static UI on Vercel; API/engine on containers | Timeouts, memory errors |
| Low-end Android performance | High | Medium | Budgets, virtualization, data-saver, real-device tests | TTI regressions, crash reports |
| Offline conflicts confuse users | Medium | Medium | Conflict copies, compare/restore, clear status, never silent overwrite | Duplicate files, support tickets |
| Stale service worker serves old builds | Medium | Medium | Build-hash cache, update prompt, smoke test on published artifact | "I don't see the fix" reports |
| Multi-tenant data leak | Low–Medium | Critical | Institution scoping, tests, audit, least privilege | Cross-tenant test failure |
| AI cost/privacy incident | Medium | High | Opt-in, caps, no training, redaction, provider review | Cost spike, user complaint |
| Solo capacity/burnout | High | High | Phased scope, feature flags, delegate/automate tests, ship smaller | Missed gates, rising WIP |

### Open decisions

1. **Portal auth:** Will Agora issue its own JWTs, use an OIDC provider, or both? This blocks secure sync.
2. **Tenancy model:** Single institution per deployment, or shared database with `institution_id`? The roadmap assumes shared schema with tenant scoping; confirm before Phase 1.
3. **Content storage:** JSONB in Postgres for all documents, or object storage above a size threshold? Decide with real file sizes.
4. **Engine hosting:** Managed container platform vs. a university-hosted VM. Affects cost, latency, and data residency.
5. **Student access:** When, if ever, do students get view-only published documents? The schema supports it; the policy does not.
6. **Offline collaboration:** Is CRDT co-editing a real requirement, or is async conflict resolution enough?
7. **AI provider:** Self-hosted vs. API; data residency and cost implications.
8. **Licensing:** Agora Office's own license, LibreOffice distribution obligations, and font licenses.

---

## 11. Success metrics

### North star

**Weekly active lecturers who create, edit, and export at least one document, sheet, or deck.** This measures real workflow adoption, not sign-ups.

### Reliability

| Metric | Target |
|---|---|
| Save success rate (local + server) | ≥ 99.9% of attempts; 100% visible on failure |
| Silent data-loss incidents | 0 |
| Sync conflict rate | < 1% of saves; 100% produce a conflict copy |
| Restore success rate | ≥ 99% |
| Crash-free sessions | ≥ 99.5% |

### Performance

| Metric | Target |
|---|---|
| Dashboard LCP on mid-range Android/3G (cached shell) | < 2.5 s |
| Editor open (document) | < 1.5 s after chunk load |
| Keystroke latency | < 50 ms p95 |
| 50k-cell sheet scroll | ≥ 30 fps on mid-range device |
| Initial JS (dashboard) | ≤ 200 KB gzipped |
| Conversion p95 (10-page DOCX → PDF) | < 20 s |

### Workflow

| Metric | Target |
|---|---|
| Attendance completion time (300 students) | < 10 minutes offline |
| Attendance export success | ≥ 99% |
| DOCX/XLSX/PPTX export opens without repair | ≥ 95% of corpus |
| PDF export success | ≥ 99% |
| Mobile task completion (create/edit/export) | ≥ 90% unassisted |

### Quality and support

| Metric | Target |
|---|---|
| Critical/high security findings open | 0 at release |
| Accessibility audit critical issues | 0 at Phase 5 |
| Support tickets per 100 active lecturers | < 5/month |
| Conversion failure rate | < 2% |
| Stale-build reports | 0 after cache fix |

### Business/institutional

- Pilot institutions retained after one semester.
- Lecturers using attendance at least twice a week.
- Export volume per active lecturer (a proxy for real work).
- Cost per active lecturer (engine/storage) within budget.
- Time-to-deploy a new institution (target: < 1 day with config, no code).

---

## 12. Appendices

### A. API examples

**Create a document**

```http
POST /api/v1/office/files
Authorization: Bearer <token>
Content-Type: application/json

{
  "kind": "doc",
  "title": "CSC 301 Course Outline",
  "courseId": "…",
  "locale": "en-GB",
  "content": { "type": "doc", "content": [] }
}
```

```json
{
  "id": "…",
  "kind": "doc",
  "title": "CSC 301 Course Outline",
  "version": 1,
  "schemaVersion": 1,
  "updatedAt": "2026-12-05T10:00:00Z"
}
```

**Update with optimistic concurrency**

```http
PUT /api/v1/office/files/{id}
Authorization: Bearer <token>
If-Match: 1
Content-Type: application/json

{ "content": { "type": "doc", "content": [ … ] }, "schemaVersion": 1 }
```

`200` returns the new version; `409` returns the current version and metadata so the client can create a conflict copy.

**Start an export job**

```http
POST /api/v1/office/exports
Authorization: Bearer <token>
Content-Type: application/json

{ "fileId": "…", "format": "pdf", "options": { "paper": "A4" } }
```

```json
{ "jobId": "…", "status": "queued" }
```

Poll `GET /api/v1/office/jobs/{jobId}` until `succeeded`, then download from a short-lived signed URL.

### B. Conversion capability matrix

| Input → output | Browser (offline) | Engine | Notes |
|---|---|---|---|
| DOCX → editor | No | Yes | LibreOffice → HTML; fidelity scored |
| Editor → DOCX | No | Yes | Engine export; fonts embedded/substituted |
| Editor → PDF | Print fallback | Yes | Engine is authoritative for pagination |
| XLSX → editor | No | Yes | openpyxl; formulas/styles/merges |
| Editor → XLSX | No | Yes | openpyxl; common features |
| CSV → sheet | Yes | Optional | Delimiter/encoding options |
| Sheet → CSV | Yes | — | Values, not formulas |
| PPTX → editor | No | Yes | python-pptx; text/images/shapes/notes |
| Editor → PPTX | No | Yes | Basic layouts; no animation parity |
| Slides → PDF/PNG | Print/PNG fallback | Yes | Per-slide export |
| ODT/ODS/ODP | No | Yes | LibreOffice filters |

### C. Institution configuration checklist

- [ ] Name, logo, brand colors, locale, time zone, currency.
- [ ] Paper default (A4/Letter/Legal/custom) and margin units.
- [ ] Term model, weeks per term, academic year labels.
- [ ] Grade scales and pass marks.
- [ ] Attendance statuses, late threshold, required percentage.
- [ ] Retention and deletion policy.
- [ ] Feature flags (AI, sharing, engine exports).
- [ ] SSO/OIDC metadata and role mapping.
- [ ] Storage quotas per lecturer/institution.
- [ ] Support contacts and privacy notice URL.

### D. Definition of done (per feature)

- [ ] Works offline or degrades with a clear message.
- [ ] Has a loading, empty, error, and success state.
- [ ] Keyboard accessible and labelled.
- [ ] Strings externalized; formats locale-aware.
- [ ] Unit/integration tests; E2E for the user path.
- [ ] Telemetry event (no PII/content).
- [ ] Documented in README/docs.
- [ ] Feature-flagged if risky; rollback path defined.
- [ ] Reviewed for auth/tenant/ownership implications.
- [ ] Performance budget respected.

### E. Internal references

- `docs/openoffice-assessment.md` — why a browser OpenOffice port is not the path.
- `docs/scalability-and-upgrade-path.md` — existing scaling assumptions.
- `AGORA_OFFICE_SUMMARY.md` — historical summary; reconcile with code.
- `agora-office/README.md` — local run instructions.
- `office-engine/README.md` (if present) — engine setup and capabilities.
- Portal `AGENTS.md` — Next.js version-specific rules; read before touching portal code.

### F. Immediate next actions (this week)

1. Fix `security.py` JWT secrets and add auth tests.
2. Fix `router.py` import and switch to header auth.
3. Choose router-vs-model schema and write the migration.
4. Fix the repository/API contract and add `GET /files/{id}`.
5. Sanitize slide JSON and remove `dangerouslySetInnerHTML`.
6. Make quota failures visible and stop lying about save state.
7. Version the service-worker cache and add a build stamp.
8. Add CI with typecheck, unit tests, engine pytest, and a Playwright smoke test.
9. Write the Phase 1 IndexedDB/sync design doc before coding it.
10. Collect the first 20 fixture files with permission and anonymize them.

---

**Bottom line:** Agora Office has a real editor foundation and a credible global product thesis. The next move is not more features; it is making the foundation trustworthy. Fix the security and data-loss defects, make persistence local-first and versioned, prove fidelity against real files, then build the academic workflows that Microsoft Office does not prioritize. That is how a small team beats a giant on the jobs that matter — anywhere in the world.
