"""
Agora Office Engine
===================

A local, stateless document engine that sits beside the Agora Office React UI.

Responsibilities
  - Detect a headless Apache OpenOffice or LibreOffice binary.
  - Convert uploaded documents (import fidelity, PDF, ODF, legacy formats).
  - Import/export XLSX and PPTX natively where AOO only has import filters.
  - Never execute macros: dedicated profile, macro security level 3, timeouts.

Run:
    pip install -r requirements.txt
    uvicorn app:app --port 8100

The OpenOffice binary is optional for native XLSX/PPTX endpoints. /health
reports whether it was found and therefore which conversions are available.
"""
from __future__ import annotations

import asyncio
import base64
import io
import os
import re
import shutil
import subprocess
import tempfile
import uuid
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any
from urllib.parse import quote

from fastapi import BackgroundTasks, FastAPI, File, Form, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse

APP_VERSION = "0.2.0"
MAX_UPLOAD_MB = int(os.getenv("MAX_UPLOAD_MB", "25"))
MAX_UPLOAD_BYTES = MAX_UPLOAD_MB * 1024 * 1024
CONVERT_TIMEOUT = int(os.getenv("CONVERT_TIMEOUT", "90"))
MAX_CONCURRENT_CONVERSIONS = int(os.getenv("MAX_CONCURRENT_CONVERSIONS", "2"))
ALLOWED_ORIGINS = [o.strip() for o in os.getenv(
    "ENGINE_CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
).split(",") if o.strip()]

PROFILE_DIR = Path(tempfile.gettempdir()) / "agora-office-engine-profile"
WORK_ROOT = Path(os.getenv("ENGINE_WORK_ROOT", tempfile.gettempdir())) / "agora-office-jobs"

_DOC_EXT = {"docx", "doc", "odt", "rtf", "html", "htm", "txt"}
_SHEET_EXT = {"xlsx", "xls", "ods", "csv"}
_SLIDE_EXT = {"pptx", "ppt", "odp"}
ALLOWED_IMPORT_EXT = _DOC_EXT | _SHEET_EXT | _SLIDE_EXT

_MEDIA_TYPES = {
    "pdf": "application/pdf",
    "html": "text/html; charset=utf-8",
    "txt": "text/plain; charset=utf-8",
    "csv": "text/csv; charset=utf-8",
    "docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    "odt": "application/vnd.oasis.opendocument.text",
    "ods": "application/vnd.oasis.opendocument.spreadsheet",
    "odp": "application/vnd.oasis.opendocument.presentation",
    "doc": "application/msword",
    "xls": "application/vnd.ms-excel",
    "ppt": "application/vnd.ms-powerpoint",
}


# ---------------------------------------------------------------------------
# Engine discovery
# ---------------------------------------------------------------------------
def _candidate_binaries() -> list[str]:
    names = ["soffice", "soffice.exe"]
    candidates: list[str] = []
    override = os.getenv("SOFFICE_BIN")
    if override:
        candidates.append(override)
    for name in names:
        found = shutil.which(name)
        if found:
            candidates.append(found)
    bases = [
        r"C:\Program Files\OpenOffice 4\program\soffice.exe",
        r"C:\Program Files (x86)\OpenOffice 4\program\soffice.exe",
        r"C:\Program Files\LibreOffice\program\soffice.exe",
        r"C:\Program Files (x86)\LibreOffice\program\soffice.exe",
        "/usr/bin/soffice",
        "/usr/local/bin/soffice",
        "/opt/libreoffice/program/soffice",
        "/Applications/LibreOffice.app/Contents/MacOS/soffice",
        "/Applications/OpenOffice.app/Contents/MacOS/soffice",
    ]
    candidates.extend(bases)
    return candidates


def _ensure_profile() -> None:
    """Create a dedicated profile with macros disabled (security level 3)."""
    user_dir = PROFILE_DIR / "user"
    user_dir.mkdir(parents=True, exist_ok=True)
    config = user_dir / "registrymodifications.xcu"
    if not config.exists():
        config.write_text(
            '<?xml version="1.0" encoding="UTF-8"?>\n'
            '<oor:items xmlns:oor="http://openoffice.org/2001/registry" '
            'xmlns:xs="http://www.w3.org/2001/XMLSchema" '
            'xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">\n'
            ' <item oor:path="/org.openoffice.Office.Common/Security/Scripting">'
            '<prop oor:name="MacroSecurityLevel" oor:op="fuse"><value>3</value></prop></item>\n'
            ' <item oor:path="/org.openoffice.Office.Common/Misc">'
            '<prop oor:name="FirstRun" oor:op="fuse"><value>false</value></prop></item>\n'
            '</oor:items>\n',
            encoding="utf-8",
        )


@dataclass
class Engine:
    path: str | None = None
    available: bool = False
    name: str = "not found"
    version: str = ""
    error: str = ""
    convert_targets: set[str] = field(default_factory=set)

    def refresh(self) -> None:
        self.path = None
        self.available = False
        self.error = ""
        for candidate in _candidate_binaries():
            if not candidate or not Path(candidate).exists():
                continue
            try:
                result = subprocess.run(
                    [candidate, "--version"],
                    capture_output=True,
                    text=True,
                    timeout=20,
                )
            except Exception as exc:  # pragma: no cover - environment dependent
                self.error = f"{type(exc).__name__}: {exc}"
                continue
            output = (result.stdout or result.stderr or "").strip()
            if result.returncode != 0 and not output:
                continue
            self.path = candidate
            self.version = output.splitlines()[0] if output else "unknown"
            lowered = output.lower()
            if "libreoffice" in lowered:
                self.name = "LibreOffice"
            elif "openoffice" in lowered:
                self.name = "Apache OpenOffice"
            else:
                self.name = "LibreOffice-compatible"
            self.available = True
            break
        if not self.available:
            self.name = "not found"
            self.version = ""
            self.error = self.error or "No soffice binary found. Set SOFFICE_BIN or install OpenOffice/LibreOffice."
            return

        _ensure_profile()
        # AOO has OOXML import only; LibreOffice can also write OOXML.
        base = {"pdf", "html", "txt", "odt", "ods", "odp", "doc", "xls", "ppt", "csv"}
        if self.name == "LibreOffice":
            base |= {"docx", "xlsx", "pptx"}
        self.convert_targets = base


engine = Engine()
engine.refresh()

_semaphore = asyncio.Semaphore(MAX_CONCURRENT_CONVERSIONS)


# ---------------------------------------------------------------------------
# App
# ---------------------------------------------------------------------------
app = FastAPI(title="Agora Office Engine", version=APP_VERSION)
app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
    expose_headers=["Content-Disposition"],
)


@app.exception_handler(HTTPException)
async def http_error(_: Request, exc: HTTPException):
    return JSONResponse(status_code=exc.status_code, content={"error": exc.detail})


@app.get("/health")
async def health() -> dict[str, Any]:
    if not engine.available:
        # Pick up a binary installed while the service is running.
        engine.refresh()
    return {
        "ok": True,
        "service": "agora-office-engine",
        "version": APP_VERSION,
        "engine": {
            "available": engine.available,
            "name": engine.name,
            "version": engine.version,
            "path": engine.path,
            "error": engine.error,
        },
        "capabilities": {
            "convert": sorted(engine.convert_targets),
            "import": sorted(ALLOWED_IMPORT_EXT | {"xlsx", "pptx"}),
            "export": sorted(engine.convert_targets | {"xlsx", "pptx"}),
            "native": {"xlsx": True, "pptx": True},
        },
        "limits": {"maxUploadMB": MAX_UPLOAD_MB, "timeoutSeconds": CONVERT_TIMEOUT},
    }


@app.get("/capabilities")
async def capabilities() -> dict[str, Any]:
    return (await health())["capabilities"]


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------
def _safe_stem(name: str) -> str:
    stem = Path(name or "document").stem
    stem = re.sub(r"[^A-Za-z0-9._ -]+", "_", stem).strip(" ._")
    return stem[:80] or "document"


def _extension(filename: str) -> str:
    return Path(filename or "").suffix.lower().lstrip(".")


async def _save_upload(upload: UploadFile, destination: Path) -> int:
    total = 0
    with destination.open("wb") as out:
        while True:
            chunk = await upload.read(1024 * 1024)
            if not chunk:
                break
            total += len(chunk)
            if total > MAX_UPLOAD_BYTES:
                raise HTTPException(413, f"File exceeds {MAX_UPLOAD_MB} MB limit")
            out.write(chunk)
    if total == 0:
        raise HTTPException(400, "Empty file")
    return total


def _cleanup(path: str) -> None:
    shutil.rmtree(path, ignore_errors=True)


def _run_soffice(input_path: Path, target: str, out_dir: Path) -> tuple[Path, str]:
    if not engine.available or not engine.path:
        raise HTTPException(503, "OpenOffice/LibreOffice is not installed on this machine.")
    if target not in engine.convert_targets:
        raise HTTPException(400, f"This engine cannot export '{target}'. Available: {', '.join(sorted(engine.convert_targets))}")
    _ensure_profile()
    cmd = [
        engine.path,
        "--headless",
        "--norestore",
        "--nolockcheck",
        "--nodefault",
        "--nofirststartwizard",
        f"-env:UserInstallation={PROFILE_DIR.as_uri()}",
        "--convert-to",
        target,
        "--outdir",
        str(out_dir),
        str(input_path),
    ]
    env = os.environ.copy()
    env.setdefault("SAL_USE_VCLPLUGIN", "svp")
    env.setdefault("HOME", str(PROFILE_DIR))
    try:
        proc = subprocess.run(
            cmd,
            capture_output=True,
            text=True,
            timeout=CONVERT_TIMEOUT,
            env=env,
        )
    except subprocess.TimeoutExpired:
        raise HTTPException(504, f"Conversion timed out after {CONVERT_TIMEOUT}s")
    log = ((proc.stdout or "") + "\n" + (proc.stderr or "")).strip()
    produced = sorted(out_dir.glob(f"*.{target}"))
    if not produced:
        raise HTTPException(422, f"Conversion produced no {target} file. {log[:500]}")
    return produced[0], log


def _hex(color: Any) -> str | None:
    try:
        value = str(color.rgb)
        if value and value != "00000000":
            return f"#{value[:6]}"
    except Exception:
        return None
    return None


# ---------------------------------------------------------------------------
# Conversions (documents, sheet/slide legacy + PDF)
# ---------------------------------------------------------------------------
@app.post("/convert")
async def convert(
    background: BackgroundTasks,
    file: UploadFile = File(...),
    target: str = Form(...),
):
    target = target.lower().lstrip(".")
    source_ext = _extension(file.filename or "")
    if source_ext not in ALLOWED_IMPORT_EXT:
        raise HTTPException(400, f"Unsupported input format '{source_ext}'")
    if target not in engine.convert_targets:
        raise HTTPException(400, f"Target '{target}' is not supported by {engine.name}")
    if not engine.available:
        raise HTTPException(503, "OpenOffice/LibreOffice is not installed. See office-engine/README.md.")

    WORK_ROOT.mkdir(parents=True, exist_ok=True)
    job = Path(tempfile.mkdtemp(prefix="job-", dir=WORK_ROOT))
    out_dir = job / "out"
    out_dir.mkdir()
    input_name = f"{_safe_stem(file.filename or 'document')}.{source_ext}"
    input_path = job / input_name
    await _save_upload(file, input_path)

    async with _semaphore:
        produced, _log = await asyncio.to_thread(_run_soffice, input_path, target, out_dir)

    final_name = f"{_safe_stem(file.filename or 'document')}.{target}"
    background.add_task(_cleanup, str(job))
    return FileResponse(
        produced,
        media_type=_MEDIA_TYPES.get(target, "application/octet-stream"),
        filename=final_name,
        background=background,
        headers={"Content-Disposition": f"attachment; filename*=UTF-8''{quote(final_name)}"},
    )


@app.post("/convert-to-html")
async def convert_to_html(
    background: BackgroundTasks,
    file: UploadFile = File(...),
):
    """Convenience wrapper used by the document importer."""
    return await convert(background=background, file=file, target="html")


# ---------------------------------------------------------------------------
# Native XLSX import/export
# ---------------------------------------------------------------------------
def _sheet_style(cell) -> dict[str, Any]:
    style: dict[str, Any] = {}
    try:
        if cell.font and cell.font.bold:
            style["bold"] = True
        if cell.font and cell.font.italic:
            style["italic"] = True
        if cell.font and cell.font.color and cell.font.color.type == "rgb":
            color = _hex(cell.font.color)
            if color:
                style["color"] = color
    except Exception:
        pass
    try:
        if cell.alignment and cell.alignment.horizontal in ("left", "center", "right"):
            style["align"] = cell.alignment.horizontal
    except Exception:
        pass
    try:
        fmt = (cell.number_format or "").lower()
        if "%" in fmt:
            style["format"] = "percent"
        elif "₦" in fmt or "$" in fmt or "currency" in fmt:
            style["format"] = "currency"
        elif fmt not in ("general", "@", ""):
            style["format"] = "number"
    except Exception:
        pass
    try:
        fill = cell.fill
        if fill and fill.fill_type == "solid":
            color = _hex(fill.fgColor)
            if color:
                style["bg"] = color
    except Exception:
        pass
    return style


@app.post("/import/xlsx")
async def import_xlsx(file: UploadFile = File(...)):
    """Return a workbook as Agora SheetData JSON (values, formulas, styles, merges)."""
    from openpyxl import load_workbook
    from openpyxl.utils import get_column_letter

    ext = _extension(file.filename or "")
    if ext not in {"xlsx", "xlsm"}:
        raise HTTPException(400, "Only XLSX/XLSM is supported for editable import. Use /convert for ODS.")
    data = await file.read()
    if len(data) > MAX_UPLOAD_BYTES:
        raise HTTPException(413, f"File exceeds {MAX_UPLOAD_MB} MB limit")
    try:
        wb = load_workbook(io.BytesIO(data), data_only=False)
    except Exception as exc:
        raise HTTPException(400, f"Could not read workbook: {exc}")

    sheets = []
    for ws in wb.worksheets:
        cells: dict[str, str] = {}
        styles: dict[str, dict[str, Any]] = {}
        max_row = 0
        max_col = 0
        for row in ws.iter_rows():
            for cell in row:
                value = cell.value
                if value is None or value == "":
                    continue
                if isinstance(value, bool):
                    text = "TRUE" if value else "FALSE"
                elif isinstance(value, (int, float)):
                    text = str(value)
                else:
                    text = str(value)
                cells[cell.coordinate] = text
                style = _sheet_style(cell)
                if style:
                    styles[cell.coordinate] = style
                max_row = max(max_row, cell.row)
                max_col = max(max_col, cell.column)
        merges = []
        try:
            for rng in ws.merged_cells.ranges:
                merges.append({
                    "id": uuid.uuid4().hex,
                    "r1": rng.min_row - 1,
                    "c1": rng.min_col - 1,
                    "r2": rng.max_row - 1,
                    "c2": rng.max_col - 1,
                })
        except Exception:
            merges = []
        widths = []
        for index in range(1, max(max_col, 10) + 1):
            letter = get_column_letter(index)
            width = None
            try:
                dim = ws.column_dimensions[letter]
                width = dim.width
            except Exception:
                pass
            widths.append(int((width or 12.5) * 7 + 5))
        sheets.append({
            "id": uuid.uuid4().hex,
            "name": (ws.title or f"Sheet {len(sheets) + 1}")[:31],
            "cells": cells,
            "styles": styles,
            "colWidths": widths,
            "rowCount": max(60, max_row + 8),
            "colCount": max(10, max_col + 2),
            "merges": merges,
        })
    if not sheets:
        raise HTTPException(400, "Workbook has no worksheets")
    return {"sheets": sheets, "activeSheet": 0}


@app.post("/export/xlsx")
async def export_xlsx(request: Request):
    """Build a real XLSX workbook from Agora SheetData JSON."""
    from openpyxl import Workbook
    from openpyxl.styles import Alignment, Font, PatternFill
    from openpyxl.utils import get_column_letter

    payload = await request.json()
    sheets = payload.get("sheets") or []
    if not isinstance(sheets, list) or not sheets:
        raise HTTPException(400, "No sheets supplied")
    if len(sheets) > 20:
        raise HTTPException(400, "Too many sheets")
    wb = Workbook()
    wb.remove(wb.active)
    for index, tab in enumerate(sheets[:20]):
        ws = wb.create_sheet(title=str(tab.get("name") or f"Sheet {index + 1}")[:31])
        cells = tab.get("cells") or {}
        if len(cells) > 200_000:
            raise HTTPException(413, "Workbook is too large to export")
        for ref, raw in cells.items():
            try:
                ws[ref] = raw
            except Exception:
                continue
        styles = tab.get("styles") or {}
        for ref, style in styles.items():
            try:
                cell = ws[ref]
            except Exception:
                continue
            if style.get("bold"):
                cell.font = Font(bold=True, color=(style.get("color") or "#000000")[1:])
            if style.get("italic"):
                cell.font = Font(italic=True)
            if style.get("color"):
                cell.font = Font(color=style["color"][1:], bold=bool(style.get("bold")), italic=bool(style.get("italic")))
            if style.get("bg"):
                cell.fill = PatternFill("solid", fgColor=style["bg"][1:])
            if style.get("align"):
                cell.alignment = Alignment(horizontal=style["align"])
            fmt = style.get("format")
            if fmt == "percent":
                cell.number_format = "0.0%"
            elif fmt == "currency":
                cell.number_format = '"₦"#,##0.00'
            elif fmt == "number":
                cell.number_format = "#,##0.00"
        for merge in tab.get("merges") or []:
            try:
                ws.merge_cells(
                    start_row=merge["r1"] + 1, start_column=merge["c1"] + 1,
                    end_row=merge["r2"] + 1, end_column=merge["c2"] + 1,
                )
            except Exception:
                pass
        widths = tab.get("colWidths") or []
        for i, px in enumerate(widths, start=1):
            try:
                ws.column_dimensions[get_column_letter(i)].width = max(6, round(float(px) / 7, 1))
            except Exception:
                pass
        ws.freeze_panes = "A2"
    WORK_ROOT.mkdir(parents=True, exist_ok=True)
    job = Path(tempfile.mkdtemp(prefix="xlsx-", dir=WORK_ROOT))
    out = job / f"{_safe_stem(str(payload.get('name') or 'workbook'))}.xlsx"
    wb.save(out)
    cleanup = BackgroundTasks()
    cleanup.add_task(_cleanup, str(job))
    return FileResponse(
        out,
        media_type=_MEDIA_TYPES["xlsx"],
        filename=out.name,
        background=cleanup,
    )


# ---------------------------------------------------------------------------
# Native PPTX import/export
# ---------------------------------------------------------------------------
def _rgb(color: str) -> Any:
    from pptx.dml.color import RGBColor
    value = color.lstrip("#")
    if len(value) == 3:
        value = "".join(ch * 2 for ch in value)
    return RGBColor.from_string(value[:6].upper())


def _read_image(data_url: str) -> io.BytesIO | None:
    if not data_url or "," not in data_url:
        return None
    try:
        header, encoded = data_url.split(",", 1)
        if "base64" not in header:
            return None
        raw = base64.b64decode(encoded)
        if len(raw) > 5 * 1024 * 1024:
            return None
        return io.BytesIO(raw)
    except Exception:
        return None


@app.post("/export/pptx")
async def export_pptx(request: Request):
    """Build an editable PPTX from Agora slide JSON."""
    from pptx import Presentation
    from pptx.enum.shapes import MSO_SHAPE
    from pptx.enum.text import PP_ALIGN
    from pptx.util import Inches, Pt

    payload = await request.json()
    slides = payload.get("slides") or []
    if not isinstance(slides, list) or not slides:
        raise HTTPException(400, "No slides supplied")
    if len(slides) > 80:
        raise HTTPException(400, "Too many slides")

    prs = Presentation()
    prs.slide_width = Inches(13.333)
    prs.slide_height = Inches(7.5)
    W, H = prs.slide_width, prs.slide_height
    blank = prs.slide_layouts[6]

    for source in slides:
        slide = prs.slides.add_slide(blank)
        bg = str(source.get("bg") or "#F7F5F0")
        slide.background.fill.solid()
        slide.background.fill.fore_color.rgb = _rgb(bg)
        text_color = str(source.get("color") or "#1E1B16")
        title = str(source.get("title") or "")
        body = str(source.get("body") or "")
        align = PP_ALIGN.CENTER if source.get("align") == "center" else PP_ALIGN.LEFT

        def add_text(text: str, x: float, y: float, w: float, h: float, size: float,
                     bold: bool = False, label: str = "Text"):
            if not text:
                return
            box = slide.shapes.add_textbox(int(x / 100 * W), int(y / 100 * H), int(w / 100 * W), int(h / 100 * H))
            box.name = label
            frame = box.text_frame
            frame.word_wrap = True
            p = frame.paragraphs[0]
            p.alignment = align
            run = p.add_run()
            run.text = text
            run.font.size = Pt(size)
            run.font.bold = bold
            run.font.color.rgb = _rgb(text_color)

        title_size = float(source.get("titleSize") or 34)
        body_size = float(source.get("bodySize") or 18)
        layout = source.get("layout")
        if layout == "title":
            add_text(title, 8, 30, 84, 22, title_size, True, "Title")
            add_text(body, 8, 54, 84, 18, body_size, False, "Body")
        elif layout == "section":
            add_text(title, 8, 35, 84, 20, title_size, True, "Title")
            add_text(body, 8, 58, 84, 15, body_size, False, "Body")
        else:
            add_text(title, 7, 7, 86, 18, title_size, True, "Title")
            add_text(body, 7, 27, 86, 30, body_size, False, "Body")

        for el in source.get("elements") or []:
            try:
                x, y, w, h = float(el.get("x", 0)), float(el.get("y", 0)), float(el.get("w", 20)), float(el.get("h", 20))
                if el.get("type") == "image":
                    stream = _read_image(str(el.get("src") or ""))
                    if stream:
                        slide.shapes.add_picture(stream, int(x / 100 * W), int(y / 100 * H), int(w / 100 * W), int(h / 100 * H))
                elif el.get("type") == "shape":
                    shape_type = MSO_SHAPE.OVAL if el.get("shape") == "ellipse" else MSO_SHAPE.RECTANGLE
                    shape = slide.shapes.add_shape(shape_type, int(x / 100 * W), int(y / 100 * H), int(w / 100 * W), int(h / 100 * H))
                    shape.fill.solid()
                    shape.fill.fore_color.rgb = _rgb(str(el.get("fill") or "#7A1F1F"))
                    shape.line.fill.background()
                    if el.get("shape") == "line":
                        shape.height = Pt(3)
                elif el.get("type") == "text":
                    text = str(el.get("text") or "")
                    if not text:
                        continue
                    box = slide.shapes.add_textbox(int(x / 100 * W), int(y / 100 * H), int(w / 100 * W), int(h / 100 * H))
                    box.name = "Text Element"
                    frame = box.text_frame
                    frame.word_wrap = True
                    p = frame.paragraphs[0]
                    p.alignment = PP_ALIGN.CENTER if el.get("align") == "center" else PP_ALIGN.LEFT
                    run = p.add_run()
                    run.text = text
                    run.font.size = Pt(float(el.get("fontSize") or 18) * 0.75)
                    run.font.bold = bool(el.get("bold"))
                    run.font.color.rgb = _rgb(str(el.get("color") or text_color))
            except Exception:
                continue

        notes = str(source.get("notes") or "")
        if notes:
            try:
                slide.notes_slide.notes_text_frame.text = notes
            except Exception:
                pass

    WORK_ROOT.mkdir(parents=True, exist_ok=True)
    job = Path(tempfile.mkdtemp(prefix="pptx-", dir=WORK_ROOT))
    out = job / f"{_safe_stem(str(payload.get('name') or 'presentation'))}.pptx"
    prs.save(out)
    cleanup = BackgroundTasks()
    cleanup.add_task(_cleanup, str(job))
    return FileResponse(
        out,
        media_type=_MEDIA_TYPES["pptx"],
        filename=out.name,
        background=cleanup,
    )


@app.post("/import/pptx")
async def import_pptx(file: UploadFile = File(...)):
    """Parse a PPTX into Agora slide JSON (text, notes, images, basic shapes)."""
    from pptx import Presentation
    from pptx.enum.shapes import MSO_SHAPE_TYPE

    ext = _extension(file.filename or "")
    if ext != "pptx":
        raise HTTPException(400, "Only PPTX is supported for editable slide import")
    data = await file.read()
    if len(data) > MAX_UPLOAD_BYTES:
        raise HTTPException(413, f"File exceeds {MAX_UPLOAD_MB} MB limit")
    try:
        prs = Presentation(io.BytesIO(data))
    except Exception as exc:
        raise HTTPException(400, f"Could not read presentation: {exc}")
    W, H = prs.slide_width, prs.slide_height
    slides = []

    def pct(value, total):
        return max(0.0, min(100.0, (float(value) / float(total)) * 100.0)) if total else 0.0

    for number, source in enumerate(prs.slides, start=1):
        title = ""
        body_parts: list[str] = []
        elements: list[dict[str, Any]] = []
        bg = "#F7F5F0"
        color = "#1E1B16"
        try:
            fill = source.background.fill
            if fill.type == 1:
                bg = _hex(fill.fore_color) or bg
        except Exception:
            pass
        for shape in source.shapes:
            try:
                if shape.shape_type == MSO_SHAPE_TYPE.PICTURE:
                    image = shape.image
                    encoded = base64.b64encode(image.blob).decode("ascii")
                    elements.append({
                        "id": uuid.uuid4().hex,
                        "type": "image",
                        "x": pct(shape.left, W), "y": pct(shape.top, H),
                        "w": pct(shape.width, W), "h": pct(shape.height, H),
                        "src": f"data:{image.content_type};base64,{encoded}",
                    })
                    continue
                if not getattr(shape, "has_text_frame", False):
                    continue
                text = (shape.text_frame.text or "").strip()
                if not text:
                    continue
                name = (shape.name or "").lower()
                is_title = "title" in name
                if not is_title:
                    try:
                        is_title = "title" in str(shape.placeholder_format).lower()
                    except Exception:
                        is_title = False
                font_size = None
                bold = False
                fill_color = None
                try:
                    paragraph = shape.text_frame.paragraphs[0]
                    run = paragraph.runs[0]
                    if run.font.size:
                        font_size = round(float(run.font.size.pt) * 1.33, 1)
                    bold = bool(run.font.bold)
                    if run.font.color and run.font.color.type == "rgb":
                        fill_color = _hex(run.font.color)
                except Exception:
                    pass
                if is_title and not title:
                    title = text
                    if fill_color:
                        color = fill_color
                elif ("subtitle" in name or "body" in name) and not body_parts:
                    body_parts.append(text)
                elif not title and (font_size or 0) >= 24 and len(text) < 160:
                    title = text
                    if fill_color:
                        color = fill_color
                else:
                    elements.append({
                        "id": uuid.uuid4().hex,
                        "type": "text",
                        "x": pct(shape.left, W), "y": pct(shape.top, H),
                        "w": max(5, pct(shape.width, W)), "h": max(4, pct(shape.height, H)),
                        "text": text,
                        "fontSize": font_size or 18,
                        "bold": bold,
                        "align": "left",
                        "color": fill_color or color,
                    })
                    if not title and len(text) < 120:
                        title = text
                        elements.pop()
                    else:
                        body_parts.append(text)
            except Exception:
                continue
        notes = ""
        try:
            notes = source.notes_slide.notes_text_frame.text or ""
        except Exception:
            pass
        body = "\n".join(body_parts).strip()
        slides.append({
            "id": uuid.uuid4().hex,
            "title": title or f"Slide {number}",
            "body": body,
            "layout": "title-content" if body or elements else "title",
            "bg": bg,
            "color": color,
            "elements": elements,
            "notes": notes,
            "transition": "none",
            "align": "left",
        })
    if not slides:
        raise HTTPException(400, "Presentation has no slides")
    return {"slides": slides, "theme": "paper", "name": _safe_stem(file.filename or "imported presentation")}
