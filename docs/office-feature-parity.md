# Agora Office — complete replacement specification

**Purpose:** define every feature Agora Office needs to be a credible replacement for Microsoft Word, Excel and PowerPoint (and WPS Office), with the current gap called out editor by editor.

**Research basis**

- Microsoft Word support hub: <https://support.microsoft.com/en-us/word>
- Microsoft Excel support hub: <https://support.microsoft.com/en-us/excel>
- Microsoft PowerPoint support hub: <https://support.microsoft.com/en-us/powerpoint>
- Microsoft Word track changes: <https://support.microsoft.com/en-us/word/training/track-changes-in-word>
- Microsoft Word table of contents: <https://support.microsoft.com/en-us/word/training/insert-a-table-of-contents>
- Microsoft Word mail merge: <https://support.microsoft.com/en-us/word/use-mail-merge-for-bulk-email-letters-labels-and-envelopes>
- Microsoft Word PDF export: <https://support.microsoft.com/en-us/word/export-word-document-as-pdf>
- Microsoft Excel functions: <https://support.microsoft.com/en-us/Excel/excel-functions-alphabetical>
- Microsoft Excel PivotTables: <https://support.microsoft.com/en-us/Excel/get-started/create-a-pivottable-to-analyze-worksheet-data>
- Microsoft Excel data validation: <https://support.microsoft.com/en-us/Excel/get-started/create-a-drop-down-list>
- Microsoft Excel freeze panes: <https://support.microsoft.com/en-us/Excel/get-started/freeze-panes-to-lock-rows-and-columns>
- Microsoft PowerPoint presenter view: <https://support.microsoft.com/en-us/PowerPoint/training/start-the-presentation-and-see-your-notes-in-presenter-view>
- Microsoft PowerPoint animations and multimedia: <https://support.microsoft.com/en-us/PowerPoint/animations-and-multimedia>
- Microsoft PowerPoint morph: <https://support.microsoft.com/en-us/PowerPoint/training/use-the-morph-transition-in-powerpoint>
- Microsoft PowerPoint Zoom: <https://support.microsoft.com/en-us/PowerPoint/use-zoom-for-powerpoint-to-bring-your-presentation-to-life>
- Apache OpenOffice Writer: <https://www.openoffice.org/product/writer.html>
- Apache OpenOffice Calc: <https://www.openoffice.org/product/calc.html>
- Apache OpenOffice Impress: <https://www.openoffice.org/product/impress.html>
- WPS Office is used as a category-level competitive reference; the detailed feature definitions below are grounded in Microsoft and OpenOffice sources.
- Broad feature context: Wikipedia pages for Microsoft Word, Excel and PowerPoint.
- Local OpenOffice source reference: `C:\Users\Mike Edeimu\Downloads\openoffice-trunk\openoffice-trunk` (`main/sw`, `main/sc`, `main/sd`, `main/starmath`, `main/chart2`, `main/oox`, `main/writerfilter`, `main/linguistic`, `main/i18npool`).

**Status key**

- **Yes** — implemented and usable.
- **Partial** — exists but limited.
- **No** — missing.
- **Out** — deliberately out of scope.

**Priority key**

- **P0** — required for a credible replacement in academic workflows.
- **P1** — expected by mainstream Office/WPS users.
- **P2** — deep parity, power users, enterprise, long tail.

---

## Coverage map

| Editor | Full matrix | Biggest credibility gaps |
|---|---|---|
| Documents | §2 | real pagination, styles/themes, comments + track changes, TOC/footnotes, image wrap, DOCX fidelity |
| Sheets | §3 | formula families, lookups/dates, named + cross-sheet refs, validation, pivots, print layout, virtualization, XLSX fidelity |
| Slides | §4 | masters/layouts, rich text/autofit, tables/charts/media, animations/morph, presenter view, PPTX fidelity |
| Shared | §1, §5 | self-hosted font pack, layout/calc/slide engines, sharing/comments/versioning, offline sync, accessibility |

---

## 0. Current baseline

| Editor | What is actually implemented |
|---|---|
| Documents | Basic rich text, headings H1?H3, body/quote, bullet/numbered lists, indent, alignment, line spacing, bold/italic/underline/strike, colours, highlight, super/subscript, links, tables with basic row/column/merge actions, images, manual page breaks, find/replace, outline, five templates, page setup (A4/Letter, portrait/landscape, margins), header/footer, page numbers, zoom, print/PDF, DOCX/ODT import, DOCX/ODT/PDF export through the optional engine. Word-parity batch: tabbed ribbon, format painter, cut/copy/paste, change case, clear formatting, title/subtitle/caption/no-spacing styles, paragraph indent, theme style sets, page colour/borders/watermarks, columns, hyphenation, line numbers, cover pages, shapes, text boxes, date/time, symbols, horizontal rule, generated/updatable Table of Contents, footnotes, numbered captions, comments + sidebar, word count dialog, read aloud, read-only mode, print/web/read layouts, ruler, gridlines, navigation pane, zoom controls, persisted settings and enriched HTML/.doc export |
| Sheets | Multi-sheet tabs, grid, roughly 60 formula functions, number/currency/percent formats, bold/italic, fill/text colour, alignment, merges, conditional formatting (comparison, contains, colour scale, data bar), row filter, sort, row/column insert/delete, column width, bar/line charts, CSV import/export, XLSX/ODS through the engine, attendance template |
| Slides | 16:9 canvas, four fixed layouts, five fixed themes, title/body text, text boxes, six shapes, images, speaker notes, three transitions, presenter overlay, PPTX/JSON through the engine, print/PDF |
| Shared | Module gateway, adapter gateway, local/API repository seam, optional conversion engine, portal embed, light/dark theme. Persistence is still browser-localStorage by default; API sync is not production-wired. |

**Not counted as complete:** the save path can fail silently; slide JSON import can execute injected HTML; the Office backend router still disagrees with the SQLAlchemy models. Those are platform prerequisites, not features.

---

## 1. Fonts and typography

Fonts are infrastructure. Without a controlled font pack, DOCX/PPTX pagination and layout are not reproducible.

| Feature | Agora | Priority |
|---|---|---|
| Self-hosted UI font | Partial (Google Fonts CDN) | P0 |
| Self-hosted document font pack | No | P0 |
| Metric-compatible Arial replacement (Liberation Sans / Arimo) | No | P0 |
| Metric-compatible Times New Roman replacement (Liberation Serif / Tinos) | No | P0 |
| Metric-compatible Courier New replacement (Liberation Mono / Cousine) | No | P0 |
| Metric-compatible Calibri replacement (Carlito) | No | P0 |
| Metric-compatible Cambria replacement (Caladea) | No | P0 |
| Metric-compatible Georgia replacement (Gelasio) | No | P0 |
| Metric-compatible Segoe UI replacement (Selawik) | No | P1 |
| Noto Sans / Noto Serif script families (Arabic, Hebrew, Devanagari, Bengali, Ethiopic, etc.) | No | P1 |
| Math fonts (STIX Two Math / Latin Modern Math / Noto Math) | No | P0 |
| Symbol fonts (OpenSymbol / Noto Sans Symbols 2 / DejaVu Sans) | Partial (OpenSymbol only in OpenOffice source) | P0 |
| Academic serif set (Source Serif 4, EB Garamond, Merriweather, Lora) | Partial (some loaded from Google Fonts) | P1 |
| Presentation themes with theme fonts | Partial (five fixed themes) | P1 |
| Font manager with previews, groups, recent fonts | No | P1 |
| Font embedding in DOCX/PPTX/PDF | No | P0 |
| Font subsetting in PDF | No | P0 |
| Missing-font warning and fallback | No | P0 |
| Metric-compatible substitution on import | No | P0 |
| OpenType kerning | Partial (browser default) | P0 |
| OpenType ligatures | No | P1 |
| Small caps / all caps | No | P1 |
| Stylistic sets and glyph variants | No | P2 |
| Oldstyle and tabular figures | No | P1 |
| Fractions and ordinal formatting | Partial | P1 |
| Superscript/subscript | Yes | P0 |
| Character spacing / scaling / position | No | P1 |
| Text effects (shadow, outline, glow, reflection, bevel, 3D) | No | P1 |
| Drop caps | No | P1 |
| WordArt | No | P1 |
| RTL and bidi text | No | P1 |
| Complex-script shaping | Browser default | P1 |
| Vertical text | No | P2 |
| Hyphenation | No | P1 |
| Line-breaking controls | No | P1 |
| Justification with word/letter spacing controls | Partial | P1 |
| Widow/orphan control | No | P0 |
| Keep-with-next / keep-together | No | P0 |
| Font version recorded in conversion jobs | No | P0 |

**Font-pack rule:** the browser, API and conversion workers must install the same versioned pack. PDF/Office exports must embed or subset the fonts. A missing font must be visible, not silently substituted.

---

## 2. Documents (Word / Writer replacement)

### 2.1 Files, document lifecycle and recovery

| Feature | Agora | Priority |
|---|---|---|
| New blank document | Yes | P0 |
| Open existing document | Yes | P0 |
| Save / Save As | Partial | P0 |
| Autosave | Partial (local only) | P0 |
| Crash recovery / recovered versions | No | P0 |
| Document properties (title, author, subject, keywords, company, language, revision) | No | P1 |
| Password to open | No | P1 |
| Restrict editing / protection | No | P1 |
| Digital signatures | No | P2 |
| Version history and restore | No | P0 |
| Compare two documents | No | P1 |
| Combine / merge revisions | No | P1 |
| Document inspector / remove hidden data | No | P2 |
| Compatibility mode | No | P2 |
| Templates gallery | Partial (five built-in templates) | P1 |
| Custom templates | No | P1 |
| Master documents / subdocuments | No | P2 |
| Export all / backup all | No | P0 |

### 2.2 Editing and text entry

| Feature | Agora | Priority |
|---|---|---|
| Rich text entry | Yes | P0 |
| Cut / copy / paste | Yes | P0 |
| Paste special (plain text, formatted, HTML, image, table) | No | P1 |
| Drag and drop text | Browser default | P1 |
| Undo / redo | Yes | P0 |
| Unlimited or very deep undo history | Partial | P1 |
| Find | Yes | P0 |
| Replace | Yes | P0 |
| Find with regex, case, whole word, formatting | No | P1 |
| Go to page/heading/bookmark | Partial (outline jump) | P1 |
| Navigation pane | Partial (outline) | P1 |
| Spellcheck | Partial (browser) | P0 |
| Grammar check | No | P1 |
| Thesaurus / dictionary | No | P1 |
| Autocorrect | No | P0 |
| Autoformat | No | P1 |
| AutoComplete / suggestions | No | P1 |
| AutoText / building blocks / Quick Parts | No | P2 |
| Word count / character count | Yes | P0 |
| Selection count | No | P1 |
| Readability statistics | No | P2 |
| Dictation / voice typing | No | P1 |
| Read aloud | No | P2 |
| Translate | No | P2 |
| Language setting per run/document | No | P1 |
| Bookmarks | No | P1 |
| Hyperlinks | Yes | P0 |
| Fields (page, pages, date, file name, etc.) | Partial (page numbers only) | P0 |
| Symbols | No | P1 |
| Equations | No | P1 |
| Comments / notes | No | P0 |
| Track changes | No | P0 |
| Accept/reject changes | No | P0 |
| Compare/merge documents | No | P1 |
| Hidden text | No | P2 |
| Read mode / focus mode / immersive reader | No | P2 |
| Dark/high-contrast document view | Partial (app dark mode) | P2 |

### 2.3 Formatting, styles and themes

| Feature | Agora | Priority |
|---|---|---|
| Font family | Yes | P0 |
| Font size | Partial (preset sizes only) | P0 |
| Bold, italic, underline, strikethrough | Yes | P0 |
| Text colour / highlight | Yes | P0 |
| Superscript / subscript | Yes | P0 |
| Small caps / all caps | No | P1 |
| Character spacing / scaling / position | No | P1 |
| Kerning / ligatures | No | P1 |
| Text effects | No | P1 |
| Clear formatting | No | P1 |
| Format painter | No | P1 |
| Paragraph alignment | Yes | P0 |
| Line spacing | Yes | P0 |
| Paragraph spacing before/after | No | P0 |
| Indentation | Yes (lists) | P0 |
| Tabs and tab stops | No | P1 |
| Bullets and numbering | Yes (basic) | P0 |
| Multilevel lists | No | P1 |
| List styles | No | P1 |
| Borders and shading | Partial (tables only) | P1 |
| Drop caps | No | P1 |
| Paragraph styles | Partial (H1–H3/body/quote) | P0 |
| Character styles | No | P0 |
| Table styles | No | P1 |
| List styles | No | P1 |
| Style inspector / manage styles | No | P1 |
| Theme fonts and theme colours | No | P1 |
| Style sets | No | P1 |
| Document defaults | No | P1 |
| Columns | No | P1 |
| Section breaks | No | P0 |
| Page breaks | Yes (manual) | P0 |
| Page setup (paper, orientation, margins) | Yes | P0 |
| Custom paper sizes | No | P1 |
| Headers and footers | Partial (single header/footer) | P0 |
| Different first page | No | P1 |
| Different odd/even pages | No | P1 |
| Page numbering formats | Partial | P1 |
| Watermark | No | P1 |
| Page borders | No | P1 |
| Line numbering | No | P2 |
| Text direction / vertical text | No | P2 |
| Grid / snap to grid | No | P2 |
| Real pagination / measured page layout | No | P0 |
| Widow/orphan and keep controls | No | P0 |

### 2.4 Tables

| Feature | Agora | Priority |
|---|---|---|
| Insert table | Yes | P0 |
| Add/delete rows and columns | Yes | P0 |
| Merge cells | Yes | P0 |
| Split cells | No | P1 |
| Row/column resize | Partial | P1 |
| Cell borders and shading | Partial | P1 |
| Cell margins | No | P1 |
| Cell alignment | Partial | P1 |
| Repeat header row | No | P0 |
| Table sort | No | P1 |
| Table formulas | No | P2 |
| Table styles | No | P1 |
| Convert text to table / table to text | No | P2 |
| Captions for tables | No | P1 |
| Nested tables | No | P1 |
| Allow row to break across pages | No | P1 |
| Table properties dialog | No | P1 |

### 2.5 Objects, images and drawing

| Feature | Agora | Priority |
|---|---|---|
| Insert image | Yes | P0 |
| Image resize | Partial | P0 |
| Image crop | No | P1 |
| Image wrap (inline, square, tight, behind, in front) | No | P0 |
| Image anchor/position | No | P0 |
| Image rotation/flip | No | P1 |
| Image effects (shadow, border, reflection, transparency) | No | P1 |
| Image alt text | No | P1 |
| Replace image | No | P1 |
| SVG support | No | P1 |
| Stock/online images | No | P2 |
| Icons | No | P2 |
| 3D models | No | P2 |
| Shapes | No (document) | P1 |
| Text boxes / frames | No | P1 |
| Drawing canvas / freeform | No | P2 |
| WordArt | No | P1 |
| Charts | No | P1 |
| SmartArt / diagrams | No | P1 |
| Equations | No | P1 |
| Symbols | No | P1 |
| Embedded objects / OLE | No | P2 |
| Hyperlinks on objects | Partial (text links) | P1 |

### 2.6 References and long documents

| Feature | Agora | Priority |
|---|---|---|
| Table of contents | No | P0 |
| Update TOC | No | P0 |
| Table of figures | No | P1 |
| Table of authorities | No | P2 |
| Footnotes | No | P0 |
| Endnotes | No | P1 |
| Footnote/endnote numbering and placement | No | P1 |
| Citations and bibliography | No | P1 |
| Citation styles | No | P2 |
| Cross-references | No | P1 |
| Captions | No | P1 |
| Index / concordance | No | P2 |
| Bookmarks | No | P1 |
| Fields and field codes | Partial | P0 |
| Mail merge | No | P1 |
| Envelopes and labels | No | P1 |
| Forms and content controls | No | P2 |
| Master documents | No | P2 |
| Section-based headers/footers | No | P0 |
| Multi-page view | No | P1 |
| Large-document performance | Unknown | P0 |

### 2.7 Review, collaboration and protection

| Feature | Agora | Priority |
|---|---|---|
| Comments / replies | No | P0 |
| Mentions and notifications | No | P1 |
| Track changes (insert/delete/format) | No | P0 |
| Accept/reject changes | No | P0 |
| Compare documents | No | P1 |
| Combine documents | No | P1 |
| Version history | No | P0 |
| Co-authoring | No | P1 |
| Presence / cursors | No | P1 |
| Sharing links and permissions | No | P0 |
| View/comment/edit roles | No | P0 |
| Document protection | No | P1 |
| Restrict formatting/editing | No | P1 |
| Digital signatures | No | P2 |
| Accessibility checker | No | P1 |
| Alt text / reading order | No | P1 |
| Tagged PDF | No | P1 |

### 2.8 Export, print and formats

| Feature | Agora | Priority |
|---|---|---|
| DOCX import | Partial (engine) | P0 |
| DOCX export | Partial (engine) | P0 |
| DOC import | Partial (engine) | P1 |
| ODT import/export | Partial (engine) | P1 |
| RTF import/export | No | P1 |
| HTML import/export | Partial | P1 |
| Plain text import/export | Partial | P0 |
| PDF export | Partial (print/engine) | P0 |
| PDF bookmarks | No | P1 |
| PDF/A | No | P2 |
| Tagged/accessible PDF | No | P1 |
| PDF forms | No | P2 |
| EPUB export | No | P2 |
| XPS export | No | P2 |
| Print preview | Partial | P1 |
| Print page range | No | P1 |
| Booklet printing | No | P2 |
| Envelopes/labels printing | No | P1 |
| Embedded fonts in exports | No | P0 |
| Round-trip fidelity tests | No | P0 |

---

## 3. Sheets (Excel / Calc replacement)

### 3.1 Workbook and file lifecycle

| Feature | Agora | Priority |
|---|---|---|
| New/open/save/save as | Partial | P0 |
| Multiple worksheets | Yes | P0 |
| Add/delete/rename sheets | Yes | P0 |
| Reorder sheets | Partial | P1 |
| Sheet tab colours | No | P2 |
| Hide/show sheets | No | P1 |
| Group sheets | No | P1 |
| Workbook properties | No | P1 |
| Version history | No | P0 |
| Templates | Partial (attendance only) | P1 |
| External workbook links | No | P2 |
| Shared workbook | No | P1 |
| Workbook protection | No | P1 |
| Export all / backup | No | P0 |

### 3.2 Calculation and formulas

| Feature | Agora | Priority |
|---|---|---|
| Formula bar | Yes | P0 |
| Arithmetic/comparison/string operators | Yes | P0 |
| Cell/range references | Yes | P0 |
| Absolute/relative references | Yes | P0 |
| Named ranges | No | P0 |
| Cross-sheet references | No | P0 |
| 3D references | No | P1 |
| Structured table references | No | P1 |
| Dynamic arrays / spill | No | P1 |
| Array formulas | No | P1 |
| LAMBDA/custom functions | No | P2 |
| Iterative calculation | No | P2 |
| Manual/automatic calculation | No | P1 |
| Calculation options / precision as displayed | No | P2 |
| Dependency graph and recalculation | Partial | P0 |
| Circular reference handling | Partial | P1 |
| Formula auditing: trace precedents/dependents | No | P1 |
| Evaluate formula | No | P1 |
| Watch window | No | P2 |
| Error checking | Partial | P1 |
| Function wizard | No | P1 |
| Date/time functions | No | P0 |
| Lookup/reference functions | No | P0 |
| Financial functions | No | P1 |
| Statistical functions | Partial | P0 |
| Engineering functions | No | P1 |
| Database functions | No | P2 |
| Text functions | Partial | P0 |
| Logical functions | Partial | P0 |
| Information functions | Partial | P1 |
| Math functions | Partial | P0 |
| Dynamic array functions (FILTER, SORT, UNIQUE, SEQUENCE, etc.) | No | P1 |
| Excel function count parity (hundreds; 484 in Excel 2016) | No (~60) | P0/P1 |

### 3.3 Data entry and editing

| Feature | Agora | Priority |
|---|---|---|
| Cell editing | Yes | P0 |
| Formula editing | Yes | P0 |
| Copy/cut/paste | Yes | P0 |
| Paste special | No | P1 |
| Fill handle / autofill | No | P1 |
| Flash fill | No | P2 |
| Multi-cell editing | Partial | P1 |
| Undo/redo | Yes | P0 |
| Find/replace | No | P0 |
| Data validation: list | No | P0 |
| Data validation: number/date/custom | No | P1 |
| Input messages and error alerts | No | P1 |
| Comments/notes | No | P1 |
| Hyperlinks in cells | No | P1 |
| Rich text in cells | No | P2 |
| Line breaks in cells | No | P1 |
| Merge cells | Yes | P0 |
| Wrap text | No | P0 |
| Shrink to fit | No | P1 |
| Cell indentation | No | P1 |
| Cell rotation | No | P1 |

### 3.4 Formatting and styles

| Feature | Agora | Priority |
|---|---|---|
| Font family/size/colour | Partial | P0 |
| Bold/italic/underline | Partial | P0 |
| Fill colour | Yes | P0 |
| Borders | No | P0 |
| Alignment | Yes | P0 |
| Number format: general | Yes | P0 |
| Number format: number | Yes | P0 |
| Number format: currency | Partial (fixed ₦) | P0 |
| Number format: accounting | No | P1 |
| Number format: date/time | No | P0 |
| Number format: percentage | Yes | P0 |
| Number format: fraction/scientific/text | No | P1 |
| Custom number formats | No | P1 |
| Negative numbers in red | No | P1 |
| Thousands separator | Partial | P1 |
| Cell styles | No | P1 |
| Table styles | No | P1 |
| Themes | No | P1 |
| Row height / column width | Partial | P0 |
| Hide/show rows/columns | No | P1 |
| Freeze panes | No | P0 |
| Split view | No | P1 |
| Conditional formatting: comparison | Yes | P0 |
| Conditional formatting: contains | Yes | P1 |
| Conditional formatting: formula-based | No | P1 |
| Conditional formatting: top/bottom | No | P1 |
| Conditional formatting: duplicates | No | P1 |
| Conditional formatting: icon sets | No | P2 |
| Conditional formatting: data bars | Yes | P1 |
| Conditional formatting: colour scales | Yes | P1 |
| Gridlines/headings toggle | Partial | P1 |
| Zoom | No | P1 |

### 3.5 Data tools and analysis

| Feature | Agora | Priority |
|---|---|---|
| Sort single column | Yes | P0 |
| Multi-level sort | No | P1 |
| AutoFilter | Yes | P0 |
| Advanced filter | No | P1 |
| Slicers | No | P2 |
| Tables | No | P1 |
| Remove duplicates | No | P1 |
| Text to columns | No | P1 |
| Group/outline | No | P2 |
| Subtotal | No | P1 |
| Consolidate | No | P2 |
| Goal seek | No | P1 |
| Solver | No | P2 |
| Scenario manager | No | P2 |
| Data tables / what-if | No | P2 |
| Forecast sheet | No | P2 |
| Pivot tables | No | P1 |
| Pivot charts | No | P1 |
| Data model / Power Pivot | No | P2 |
| Power Query / data import | No | P2 |
| External data connections | No | P2 |
| Stocks/geography data types | No | P2 |
| Web queries | No | P2 |
| CSV import/export | Yes | P0 |
| XML/JSON import | Partial (CSV/JSON for Office files only) | P2 |

### 3.6 Charts and objects

| Feature | Agora | Priority |
|---|---|---|
| Bar chart | Yes | P0 |
| Line chart | Yes | P0 |
| Pie/doughnut | No | P0 |
| Area chart | No | P1 |
| Scatter/bubble | No | P1 |
| Combo chart | No | P1 |
| Secondary axis | No | P1 |
| Data labels | No | P1 |
| Trendlines | No | P1 |
| Error bars | No | P2 |
| Chart titles/axes/gridlines/legend | Partial | P1 |
| Chart styles/templates | No | P2 |
| Sparklines | No | P2 |
| Pivot charts | No | P1 |
| Images | No | P1 |
| Shapes | No | P1 |
| Text boxes | No | P1 |
| SmartArt | No | P2 |
| Equations | No | P2 |
| Form controls | No | P2 |
| Hyperlinks | No | P1 |

### 3.7 View, print and collaboration

| Feature | Agora | Priority |
|---|---|---|
| Freeze panes | No | P0 |
| Split view | No | P1 |
| Page layout view | No | P1 |
| Print area | No | P1 |
| Print titles / repeat rows | No | P1 |
| Page breaks | No | P1 |
| Headers/footers | No | P1 |
| Scaling/fit to page | No | P1 |
| Margins/orientation/paper size | No | P1 |
| Print preview | No | P1 |
| PDF export | Partial (engine) | P0 |
| Comments | No | P1 |
| Track changes | No | P1 |
| Co-authoring | No | P1 |
| Sharing/permissions | No | P0 |
| Version history | No | P0 |
| Sheet/workbook protection | No | P1 |
| Range protection | No | P2 |
| Audit log | No | P2 |

### 3.8 Performance and interoperability

| Feature | Agora | Priority |
|---|---|---|
| Virtualized grid | No | P0 |
| 10k+ rows usable | No | P0 |
| 100k+ rows | No | P1 |
| 1M rows / 16k columns | No | P2 |
| Worker/WASM calculation | No | P1 |
| XLSX import/export with formulas/styles/merges | Partial | P0 |
| XLSX charts/conditional formats/pivots | No | P1 |
| XLS/XLSM/XLSB | No | P2 |
| ODS import/export | Partial | P1 |
| CSV | Yes | P0 |
| PDF | Partial | P1 |
| Round-trip fixture tests | No | P0 |

---

## 4. Slides (PowerPoint / Impress replacement)

### 4.1 Presentation and file lifecycle

| Feature | Agora | Priority |
|---|---|---|
| New/open/save/save as | Partial | P0 |
| Multiple slides | Yes | P0 |
| Add/duplicate/delete/reorder slides | Yes | P0 |
| Sections | No | P1 |
| Custom shows | No | P2 |
| Slide size/orientation | Partial (16:9 fixed) | P0 |
| Templates | Partial (five themes) | P1 |
| Slide masters | No | P0 |
| Multiple masters | No | P1 |
| Presentation properties | No | P1 |
| Version history | No | P0 |
| Export all / backup | No | P0 |

### 4.2 Design and layout

| Feature | Agora | Priority |
|---|---|---|
| Slide master | No | P0 |
| Layouts with placeholders | Partial (four fixed layouts) | P0 |
| Theme fonts | Partial (fixed themes) | P0 |
| Theme colours | Partial | P0 |
| Background styles | Partial (per-slide colour) | P1 |
| Grid | No | P0 |
| Guides | No | P0 |
| Rulers | No | P0 |
| Snap to grid/objects | No | P0 |
| Align | No | P0 |
| Distribute | No | P1 |
| Group/ungroup | No | P0 |
| Z-order | Partial (bring to front) | P1 |
| Rotate/flip | No | P1 |
| Format painter | No | P1 |
| Eyedropper | No | P1 |
| Watermark | No | P2 |
| Slide background image | Partial (single image) | P1 |

### 4.3 Text

| Feature | Agora | Priority |
|---|---|---|
| Title/body placeholders | Yes | P0 |
| Rich text runs | Partial | P0 |
| Font family/size/colour | Partial | P0 |
| Bold/italic/underline | Partial | P0 |
| Bullets | No (plain text) | P0 |
| Numbering | No | P0 |
| Indentation | No | P1 |
| Line spacing | No | P1 |
| Paragraph spacing | No | P1 |
| Autofit | No | P0 |
| Text direction | No | P1 |
| Columns | No | P1 |
| WordArt | No | P1 |
| Text effects | No | P1 |
| Spelling/language | No | P1 |
| Font embedding | No | P0 |

### 4.4 Objects, images and media

| Feature | Agora | Priority |
|---|---|---|
| Text boxes | Yes | P0 |
| Rectangle/ellipse/line | Yes | P0 |
| Rounded box/triangle/arrow/star | Yes | P1 |
| Full shape library | No | P1 |
| Connectors | No | P1 |
| Freeform | No | P2 |
| Icons | No | P2 |
| SmartArt/diagrams | No | P1 |
| Charts | No | P1 |
| Tables | No | P0 |
| Equations | No | P1 |
| Images | Yes | P0 |
| Image crop | No | P1 |
| Image mask | No | P2 |
| Image transparency | No | P1 |
| Image effects | No | P1 |
| Image alt text | No | P1 |
| Audio | No | P1 |
| Video | No | P1 |
| Screen recording | No | P2 |
| Embedded objects | No | P2 |
| Hyperlinks | No | P1 |
| Action buttons | No | P2 |
| 3D models | No | P2 |
| Cameo | No | P2 |

### 4.5 Animation and transitions

| Feature | Agora | Priority |
|---|---|---|
| Transition: none/fade/slide/zoom | Yes | P0 |
| Full transition set | No | P1 |
| Morph transition | No | P1 |
| Entrance animations | No | P1 |
| Emphasis animations | No | P1 |
| Exit animations | No | P1 |
| Motion paths | No | P2 |
| Animation pane | No | P1 |
| Timing/delay/duration | No | P1 |
| Triggers | No | P2 |
| Reorder animations | No | P1 |
| Animation painter | No | P2 |

### 4.6 Slide show and presenting

| Feature | Agora | Priority |
|---|---|---|
| Full-screen presentation | Yes | P0 |
| Next/previous slide | Yes | P0 |
| Presenter overlay/notes | Partial | P1 |
| Presenter view (current/next, notes, timer) | No | P0 |
| Audience display | No | P2 |
| Laser pointer | No | P1 |
| Pen/highlighter | No | P1 |
| Black/white screen | No | P1 |
| Custom shows | No | P2 |
| Sections | No | P1 |
| Slide zoom / summary zoom | No | P1 |
| Rehearse timings | No | P1 |
| Record slideshow | No | P1 |
| Export video/GIF | No | P1 |
| Live presentation / broadcast | No | P2 |
| Remote control | No | P2 |
| Subtitles/captions | No | P2 |
| Presenter coach | No | P2 |

### 4.7 Review, collaboration and interoperability

| Feature | Agora | Priority |
|---|---|---|
| Comments | No | P1 |
| Mentions/notifications | No | P2 |
| Compare presentations | No | P2 |
| Co-authoring | No | P1 |
| Sharing/permissions | No | P0 |
| Version history | No | P0 |
| Accessibility checker | No | P1 |
| Reading order | No | P1 |
| Alt text | No | P1 |
| Handouts | No | P1 |
| Notes pages | Partial | P1 |
| PPTX import/export | Partial (engine) | P0 |
| PPT import/export | No | P1 |
| ODP import/export | No | P1 |
| PDF export | Partial | P0 |
| Images export | No | P1 |
| Video export | No | P2 |
| Round-trip fixture tests | No | P0 |

---

## 5. Shared platform replacement features

| Feature | Agora | Priority |
|---|---|---|
| Unified file manager (recent/starred/all/search/trash) | Partial | P0 |
| Folders and tags | No | P1 |
| File versions and restore | No | P0 |
| Sharing links and permissions | No | P0 |
| Course-scoped sharing | No | P1 |
| View/comment/edit roles | No | P0 |
| Comments/replies/mentions | No | P0 |
| Track changes | No | P0 (docs) |
| Compare/merge | No | P1 |
| Co-authoring/presence | No | P1 |
| Notifications | Partial (portal) | P1 |
| Search across content | Partial (file names) | P1 |
| Templates gallery | Partial | P1 |
| Institution branding/themes | No | P1 |
| Clipboard with paste options | No | P1 |
| Format painter | No | P1 |
| Command search | No | P1 |
| Ribbon/contextual tabs | No | P1 |
| Mini toolbar | No | P1 |
| Keyboard shortcut map | Partial | P1 |
| Accessibility checker | No | P1 |
| Screen-reader semantics | Partial | P1 |
| Alt text management | No | P1 |
| Tagged PDF | No | P1 |
| Locale packs | No | P1 |
| RTL/bidi UI and documents | No | P1 |
| Localized dates/numbers/currency | Partial | P1 |
| Institution-configured paper/terms/grading | No | P1 |
| Offline editing | Partial | P0 |
| IndexedDB/asset store | No | P0 |
| Background sync/outbox | No | P0 |
| Conflict copies | No | P0 |
| Export-all/restore | No | P0 |
| PWA install/update prompt | Partial | P1 |
| Mobile editing | Partial | P1 |
| Touch targets/mobile layouts | Partial | P1 |
| AI drafting/rewrite/summarise | No (portal AI only) | P2 |
| AI slide generation | No | P2 |
| AI formula help | No | P2 |
| AI data analysis | No | P2 |
| AI privacy controls | No | P1 |
| Tenant administration | No | P2 |
| Quotas | No | P1 |
| Audit log | Partial (portal) | P1 |
| Retention/legal hold | No | P2 |
| Backup/restore | No | P1 |
| Observability | Partial | P1 |
| Extensions/add-ins | No | Out |
| VBA/macros | No | Out |
| Third-party plugin model | No | P2 |

---

## 6. Replacement ladder

### Level 1 — Credible academic replacement (P0)
- Fix save, sync, auth and import safety first.
- Font pack and metric-compatible substitution.
- Documents: styles, pagination, sections, headers/footers, footnotes, comments, track changes, TOC, references, tables, image wrap, PDF/DOCX fidelity.
- Sheets: formula breadth, cross-sheet/named ranges, validation, freeze, full number formats, charts, virtualization, XLSX fidelity.
- Slides: masters/layouts, theme editor, rich text/autofit, shape/connector tools, tables/charts, presenter view, PPTX fidelity.
- Shared: sharing, permissions, version history, comments, offline sync, templates, accessibility.

### Level 2 — Competitive with WPS for general academic work (P1)
- Documents: equations, citations, cross-references, mail merge, compare/merge, forms, EPUB.
- Sheets: pivots, advanced charts, data tools, goal seek/solver, conditional formatting, tables.
- Slides: animation pane, morph, media, recording/video export, Zoom, custom shows.
- Shared: ribbon/command search/format painter, locale packs, RTL, mobile, admin quotas.

### Level 3 — Deep Office parity (P2)
- Advanced layout, master documents, bibliography/index, digital signatures, PDF forms/tagging.
- Full formula families, 1M-row models, external data, Power Query/Data Model.
- Advanced animation/morph, 3D, media editing, broadcast.
- Enterprise tenancy, retention, audit, backup, co-authoring at scale.
- Macros/VBA/add-ins remain out of scope unless customers require them.

---

## 7. Architecture implications

1. **Writer needs a layout engine.** Browser CSS alone cannot produce Word-compatible pagination, footnotes, sections and headers. Use fast approximate layout in the editor and authoritative server-side layout for PDF/DOCX validation.
2. **Sheets needs a real calculation engine.** Expand the current TypeScript engine with dependency graphs, cross-sheet references, named ranges, dynamic arrays and function families. Use a Web Worker/WASM for large sheets.
3. **Slides needs a scene graph with master inheritance.** Add masters, placeholders, text autofit, shape connectors, media and animation timelines. Canvas rendering alone is not enough.
4. **Fonts are shared infrastructure.** The browser, API and conversion workers must use the same versioned font pack. Store font names, embedding flags and font-pack version in the document.
5. **Interoperability is a test discipline.** Build a fixture corpus of real DOCX/XLSX/PPTX/PDF files and score round-trips. A feature is not done until the exported file opens without repair.
6. **Collaboration comes after versioning.** Comments, sharing and version history first; CRDT/co-authoring later.
7. **Keep services separated.** Portal, Office web, Office API, conversion workers, asset store, collaboration and search remain independently deployable behind versioned contracts.

---

## 8. Immediate build order

1. Save/sync/auth/sanitize foundation.
2. Font pack + metric-compatible substitution + PDF embedding.
3. Documents P0 (styles, pagination, sections, footnotes, comments, track changes, TOC).
4. Sheets P0 (formula breadth, cross-sheet refs, validation, freeze, formats, charts, virtualization).
5. Slides P0 (masters, layouts, rich text, shapes, tables/charts, presenter view).
6. Shared P0 (sharing, permissions, version history, offline sync, templates, accessibility).
7. Fidelity fixture corpus and round-trip CI.
8. P1/P2 depth in the order above.

The long pole is not the toolbar. It is the document layout engine, the calculation engine, the slide scene graph, and font/interop fidelity.
