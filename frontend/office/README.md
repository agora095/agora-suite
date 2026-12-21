# Agora Office

A modern browser office suite and the productivity half of the Agora ecosystem.
Three real editors, one design system, and a headless OpenOffice/LibreOffice
engine for document fidelity.

```powershell
# UI
cd "C:\Users\Mike Edeimu\OneDrive\Belgeler\agora suite\frontend\office"
npm install
npm run dev

# Engine (optional; native XLSX/PPTX work without it)
cd ..\..\backend\office-engine
pip install -r requirements.txt
.\start-engine.bat
```

Open **http://localhost:5173**. Engine status appears in the dashboard header.

---

## Architecture

The shell is a thin registry consumer. Each editor is an independent module;
storage and conversion are adapters, never direct feature dependencies.

```
App.tsx (shell)
   │ moduleGateway.home() / editorFor(kind)
   ▼
src/modules/{dashboard,documents,sheets,slides}/module.ts
   │ adapterGateway.require('repository' | 'engine' | ...)
   ▼
repository (localStorage | Agora API)        engine (HTTP :8100)
                                              ├─ soffice --headless (AOO/LibreOffice)
                                              └─ openpyxl/python-pptx (native OOXML)
```

- `src/core/gateway/` holds `ModuleGateway`, `AdapterGateway` and the default
  adapters. Higher adapter priority wins.
- `src/modules/index.ts` is the only place the shell registers features.
  `VITE_OFFICE_MODULES=a,b` can restrict a build.
- Editors remain code-split: Dashboard, DocEditor, SheetEditor and SlidesEditor
  are separate production chunks loaded on demand.
- Adding a feature is a manifest in `src/modules/<id>/module.ts` plus one
  registration line. The dashboard quick cards are derived from the registry.

Apache OpenOffice is a C++/UNO/VCL desktop suite with no web build; it cannot be
ported into this UI. It is used where it is strongest: conversion and PDF/ODF.
See `../../docs/openoffice-assessment.md` for the source inspection.

Important format fact: **Apache OpenOffice imports DOCX/XLSX/PPTX but only
exports PDF, ODF and legacy `.doc/.xls/.ppt`.** LibreOffice (the fork) can also
export DOCX/XLSX/PPTX. The UI reads `/health` and hides conversions the engine
cannot perform.

---

## What works

### Dashboard
- Create document / spreadsheet / presentation
- Recent, Starred, All filters; live search; rename, duplicate, star, delete
- Import DOCX/ODT/DOC/XLSX/ODS/PPTX/CSV/HTML/JSON (capability-aware)
- Autosave to `localStorage`; persistence across reloads
- Engine status chip + setup modal (binary, capabilities, limits)
- Agora attendance shortcut: CSC 301 sheet with 12 students, live percentages,
  75% at-risk highlighting

### Mobile & touch
- Editors adapt to phone widths: compact topbars with a **More** action menu, swipeable single-row toolbars, full-width document pages, horizontal sheet grid, and a slide filmstrip with the design panel as a bottom sheet
- Dashboard, sheets, slides, modals and side panels use safe-area padding, 40px+ touch targets and 16px form controls to avoid mobile zoom
- Portal embeds the optimized Office build at `/office-app`

### Documents (vs Word)
- **Word-style ribbon tabs:** Home, Insert, Design, Layout, References, Review, View
- **Home:** cut/copy/paste, format painter, font family + size (grow/shrink), bold/italic/underline/strikethrough, text + highlight colour, super/subscript, change case, clear formatting
- **Styles:** Body, Title, Subtitle, Heading 1?3, Quote, Caption, No spacing
- **Paragraph:** bullets, numbering, list + paragraph indent, four alignments, five line-spacing presets, paragraph spacing presets
- **Design:** four document themes, page colour, page borders, watermark, paragraph spacing
- **Layout:** page size/orientation/margins, one to three columns, hyphenation, line numbers, page breaks
- **Insert:** cover pages (three layouts), shapes (six kinds + colours + labels), editable text boxes (simple/callout/note), date & time, symbols, horizontal rule, comments, header/footer setup
- **References:** generated Table of Contents (insert + update from headings with page numbers), footnotes (insert, edit, delete, listed at the page foot), captions with numbering
- **Review:** word count dialog (pages, words, characters, paragraphs, reading time), comments with sidebar and delete, read-only mode with unlock, read aloud (Web Speech)
- **View:** print layout, web layout, read mode, ruler, gridlines, navigation pane, zoom in/out/100%
- **Tables & media:** configurable tables with add/delete rows/columns and merge, inline images, links, manual page breaks
- **Files:** find & replace with count + match case, document outline, five templates, import DOCX/ODT/DOC/RTF via the engine, export PDF/DOCX/ODT via the engine, Word-compatible `.doc`, HTML (including TOC, footnotes, watermark), Print/PDF, autosave
- **Shortcuts:** Ctrl/Cmd+S, F, K, Ctrl+Enter page break; Escape exits read mode

Still missing: track changes, equations, citations/bibliography, mail merge, image text wrap, true Word pagination/repeating headers, and DOCX round-trip fidelity for the new shapes, text boxes, comments and footnotes.

### Sheets (vs Excel)
- Multi-sheet workbook: add, switch, rename, delete
- Formula engine: arithmetic, comparisons, `&`, refs, ranges
  - `SUM AVERAGE COUNT COUNTA MIN MAX MEDIAN`
  - `IF IFERROR AND OR NOT ROUND INT MOD POWER SQRT`
  - `COUNTIF SUMIF CONCAT LEN UPPER LOWER TRIM`
  - cycle detection (`#CYCLE!`), `#DIV/0!`, `#VALUE!`, `#NAME?`
- Range selection, bold/italic, alignment, fill/text colour
- General/number/currency (₦)/percent formats
- Copy/cut/paste with relative-reference formula shifting; TSV paste
- 80-step undo/redo
- Insert/delete rows/columns with formula/merge remapping; column width
- Merge/unmerge; conditional formatting (>, <, ≥, ≤, =, contains)
- Row filtering with visible filter bar
- Sort by active column
- Bar/line charts from a selection
- CSV import/export
- **XLSX import/export with formulas, styles and merges (native engine)**
- ODS import as values / ODS export via the OpenOffice engine
- Agora attendance CSV import → percentages + `AT RISK`

Still missing: pivot tables, data validation, freeze panes, multi-level filters,
array formulas, macros, full chart authoring.

### Slides (vs PowerPoint)
- 16:9 canvas, four layouts, five themes, per-slide colours
- Text alignment and title/body sizes
- Text boxes, rectangles, ellipses, lines, images
  - drag to move, handle to resize, bring to front, delete
- Add/duplicate/delete/reorder slides; sorter view
- Speaker notes panel + presenter overlay (`N`)
- Fade / slide / zoom transitions; full-screen presentation
- Print/PDF every slide; JSON import/export
- **PPTX import/export with text, shapes, images and notes (native engine)**

Still missing: PPTX animations/morph, advanced shapes, image crop, slide masters,
charts/tables on slides, collaborative presenting.

---

## Verification

```powershell
cd frontend/office
node playtest.cjs            # 18 core checks
node playtest-advanced.cjs   # 34 advanced editor checks
node playtest-word.cjs       # Word-equivalence checks (ribbon, styles, TOC, footnotes, comments, views)
node playtest-mobile.cjs     # phone layout checks (390px: portal embed, editors, drawers, menus)
node playtest-engine.cjs     # 8 engine integration checks (engine on :8100)
```

The core and advanced suites pass. When the optional engine is not running,
the dashboard health probe logs two expected `ERR_CONNECTION_REFUSED` console
messages; they are not app errors and do not affect editing. Engine service
tests:

```powershell
cd ../../backend/office-engine
python -m pytest -q          # 5 tests (no office binary required)
```

The engine endpoint tests build and re-read real XLSX/PPTX files. The DOCX/PDF
conversion path is wired and capability-gated; it needs an installed AOO/LO
binary, which is **not installed in this environment** — the engine correctly
reports that instead of failing silently.

## Project layout

```
frontend/office/
├─ src/
│  ├─ App.tsx                  thin shell: registry-resolved home/editor
│  ├─ core/gateway/            module registry, adapter gateway, defaults
│  ├─ modules/
│  │  ├─ dashboard/            home screen manifest + component
│  │  ├─ documents/            TipTap editor manifest + component + helpers
│  │  ├─ sheets/               workbook manifest + component
│  │  ├─ slides/               deck manifest + component
│  │  ├─ define.ts             manifest helper
│  │  └─ index.ts              the single registration point
│  ├─ components/icons.tsx
│  ├─ index.css                design system
│  ├─ types.ts                 OfficeFile / DocData / SheetData / SlidesData
│  └─ lib/
│     ├─ engine.ts             engine client + capabilities
│     ├─ repository.ts         local/API repository implementations
│     ├─ formula.ts            tokenizer, parser, evaluator, CSV, ref shifting
│     ├─ fonts.ts
│     └─ storage.ts            localStorage schema, attendance sample, downloads
├─ playtest*.cjs               browser checks
└─ dist/                       production build

office-engine/
├─ app.py                      FastAPI conversion + native XLSX/PPTX
├─ Dockerfile                  LibreOffice image (profile: office)
├─ requirements.txt
├─ tests/test_app.py
└─ README.md

docs/openoffice-assessment.md  source inspection, reuse and licensing
docs/agora-office-ms-office-roadmap.md  source-grounded product and engineering roadmap
```

## Agora integration

- **Standalone:** `LocalRepository` persists to `localStorage` (schema v2 with
  forward migrations), which is the default.
- **Hosted:** set `VITE_API_URL` and the higher-priority `ApiRepository` loads
  and saves through `GET/PUT /api/v1/office/files` using the bearer token stored
  under `agora-office-token`.
- **Engine discovery:** `GET /api/v1/office/engine` on the backend resolves the
  `office-engine` adapter and probes its `/health`, so the UI does not need a
  hard-coded engine host.
- **Portal embed:** the portal copies this build into `public/office-app` with
  `npm run office:sync` and resolves the embed path through its own `office`
  adapter. The editor is unchanged by that step.

Attendance CSVs already follow the Agora export columns, and the CSC 301
sample sheet behaves exactly as before the module split.

See `../docs/agora-office-ms-office-roadmap.md` for the full source audit,
global-first architecture, and phased plan.

## Honest position on “Office parity”

OpenOffice's engines are decades of engineering; a browser UI plus a conversion
engine is the realistic architecture. The suite is a genuinely functional modern
editor with a broad working subset, not a byte-for-byte clone. Controls are only
shown when they work. AOO's import-only OOXML limitation is surfaced in the UI
rather than hidden.
