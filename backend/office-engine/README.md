# Agora Office Engine

The engine is the "use their suite" layer. It runs **Apache OpenOffice or
LibreOffice headless** beside the React UI and handles document conversion,
PDF/ODF fidelity, and Office-format import/export.

It is deliberately a separate service:

```
React editors (clean UI, local autosave, live editing)
        │  HTTP (localhost:8100)
        ▼
office-engine (FastAPI)
        │  subprocess, no shell, 90 s timeout, macro security level 3
        ▼
soffice --headless  (Apache OpenOffice or LibreOffice)
```

The UI never embeds or ports OpenOffice's C++/UNO/VCL code. That code is a
desktop application with no web/WASM target; see `../../docs/openoffice-assessment.md`.

## Why an engine instead of a port

- Writer/Calc/Impress are C++ UNO components tied to VCL, UNO ABI and native
  widgets. They cannot run in a browser without an enormous rewrite.
- Apache OpenOffice's OOXML filters are **import-only** for DOCX/XLSX/PPTX.
  It writes PDF, ODF, `.doc`, `.xls`, `.ppt`.
- LibreOffice (the fork) can also export DOCX/XLSX/PPTX and is the better
  choice when modern Office export matters.
- The clean React front end is kept; the engine supplies the fidelity and
  format work that would otherwise be missing.

## Start it

### Option A — use an installed suite (recommended for development)

1. Install Apache OpenOffice or LibreOffice.
2. If `soffice` is not on PATH, set its full path:
   ```powershell
   setx SOFFICE_BIN "C:\Program Files\LibreOffice\program\soffice.exe"
   ```
   (Open `office-engine/start-engine.bat` in a new terminal afterwards.)
3. Start the service:
   ```powershell
   cd "C:\Users\Mike Edeimu\OneDrive\Belgeler\agora suite\office-engine"
   pip install -r requirements.txt
   .\start-engine.bat
   ```
4. Open http://localhost:8100/health. `engine.available` should be `true`.

### Option B — Docker (LibreOffice inside the image)

```powershell
cd "C:\Users\Mike Edeimu\OneDrive\Belgeler\agora suite"
docker compose --profile office up -d --build office-engine
```

The image is ~700 MB because it installs LibreOffice Writer/Calc/Impress.
Point `SOFFICE_BIN` at an Apache OpenOffice binary outside Docker if you
specifically need AOO.

### Point the UI at another engine URL

```powershell
# agora-office
$env:VITE_ENGINE_URL = "http://192.168.1.20:8100"
npm run dev
```

## API

| Method | Path | Purpose |
|---|---|---|
| GET | `/health` | service + binary status, capabilities, limits |
| GET | `/capabilities` | formats only |
| POST | `/convert` | multipart `file` + `target` → converted file |
| POST | `/convert-to-html` | convenience for document import |
| POST | `/import/xlsx` | XLSX → Agora `SheetData` JSON |
| POST | `/import/pptx` | PPTX → Agora `SlidesData` JSON |
| POST | `/export/xlsx` | Agora `SheetData` → real XLSX (formulas/styles/merges) |
| POST | `/export/pptx` | Agora `SlidesData` → editable PPTX (text/shapes/images/notes) |

Native XLSX/PPTX endpoints use `openpyxl` / `python-pptx` and work **without**
OpenOffice. Document conversion and PDF/ODF require the binary.

### Capability matrix

| Format | Apache OpenOffice | LibreOffice |
|---|---|---|
| DOCX / ODT / DOC import | ✅ (DOCX import) | ✅ |
| XLSX / ODS / XLS import | ✅ (XLSX import) | ✅ |
| PPTX / ODP / PPT import | ✅ (PPTX import) | ✅ |
| PDF export | ✅ | ✅ |
| ODT / ODS / ODP export | ✅ | ✅ |
| DOC / XLS / PPT export | ✅ | ✅ |
| DOCX / XLSX / PPTX export | ❌ (no OOXML export filters) | ✅ |
| Editable XLSX import/export | ✅ native endpoint (either) | ✅ native endpoint |
| Editable PPTX import/export | ✅ native endpoint (either) | ✅ native endpoint |

The frontend reads `/health` and only offers conversions the engine reports.

## Security

- Dedicated LibreOffice/OpenOffice profile with `MacroSecurityLevel = 3`
  (macros disabled) and `FirstRun = false`.
- Headless flags: `--headless --norestore --nolockcheck --nodefault
  --nofirststartwizard`, isolated `-env:UserInstallation`.
- No shell; fixed executable and argument list. Filenames are sanitized.
- 25 MB upload cap, extension allowlist, 90 s timeout, max 2 concurrent jobs.
- Each job gets a random temp directory, deleted after the response.
- Run in the container or a low-privilege account. Do not expose port 8100
  publicly without auth/rate limiting.

Residual risk: converting hostile documents is never zero-risk. The engine
should be deployed in a container/sandbox with no network and no valuable
filesystem, and be restarted or recreated periodically.

## Tests

```powershell
cd backend/office-engine
python -m pytest -q
```

5 tests: health/capabilities, safe rejection, XLSX round-trip, PPTX
round-trip (title/body/notes), empty workbook rejection.
No OpenOffice binary is required for these.

Frontend integration:

```powershell
cd frontend/office
node playtest-engine.cjs
```

Checks the engine chip/modal, real XLSX export → re-import, real PPTX export →
re-import, and the offline DOCX path.

## Licensing and attribution

- Apache OpenOffice is Apache License 2.0. Its `NOTICE` credits Oracle, IBM,
  Apache Lucene/APR/POI and bundled third-party libraries. If you redistribute
  an AOO-derived build, preserve `LICENSE`/`NOTICE` and third-party notices.
- LibreOffice is primarily MPL-2.0 (with LGPLv3 components). Invoking its
  binary from this service is normal use; redistributing a modified build
  triggers MPL source obligations for those files.
- The Docker image installs LibreOffice at build time. Keep its license files
  if you redistribute the image.
- "Apache OpenOffice" is an Apache trademark. Agora Office is an independent
  product; do not brand it as OpenOffice.

## Honest limitations

- Editing still happens in the Agora React editors. The engine converts
  documents; it does not stream a native Writer/Calc/Impress canvas into the
  browser.
- ODF import to the editor is values-based for spreadsheets (CSV), and
  presentations support PPTX (native) or ODP→PPTX when LibreOffice is present.
- Formula fidelity is limited by the Agora engine; DOCX pagination fidelity is
  not Word-perfect.
- A future UNO bridge could give direct document manipulation and round-trip
  fidelity, at the cost of a stateful, heavier service.
