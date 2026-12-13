# Agora Office — Modern Web-Based Office Suite

## Project Overview

Agora Office is a modern, browser-based productivity suite inspired by Apache OpenOffice but designed from the ground up for the web. It features a clean minimal interface, fast document editing, professional spreadsheet functionality, and modern presentation creation — all within a consistent design system.

## Architecture

### Frontend Stack
- **React 18** with TypeScript
- **Vite 5** for fast dev server and builds
- **Tailwind CSS 3** for styling with custom design tokens
- **TipTap** (ProseMirror-based) for rich text editing
- Custom formula engine for spreadsheets

### Design System
- Clean white/soft-neutral backgrounds
- Subtle borders (1px, #E0D8D0)
- Inter font family with custom sizing
- Accent color: Bordeaux (#8B0000) with gold (#D4AF37) highlights
- 8px border-radius consistent throughout
- Subtle animations (0.2s ease) with reduced-motion support
- Focus-visible rings for accessibility
- Generous spacing and typographic scale

## Application Structure

### 1. DOCUMENTS (Writer Alternative)
- Rich text editor with TipTap/ProseMirror
- Font formatting (families, sizes, colors)
- Headings, paragraphs, lists, indentation
- Bold, italic, underline, strikethrough
- Tables, images, media insertion
- Page margins, orientation, headers, footers
- Page numbering and manual page breaks
- Find and replace, word count, outline navigation
- Undo/redo history
- Document templates
- Canonical TipTap JSON storage (matches the Agora backend)
- Export to PDF/DOCX/ODT via the office engine, plus .doc and HTML
- Import DOCX/ODT via the office engine; HTML import offline

### 2. SHEETS (Calc Alternative)
- Editable spreadsheet grid (100 rows × 26 columns)
- Functional formula engine with:
  - `SUM`, `AVERAGE`, `COUNT`, `MIN`, `MAX`
  - `IF` function with cell references
  - Column letters (A, B, C, ..., Z, AA, AB, ...)
  - Sorting and filtering
  - Conditional formatting support
- Charts and graphs (framework ready)
- Copy and paste support
- CSV, XLSX, and ODS import/export

### 3. SLIDES (Impress Alternative)
- Multiple slides with drag-and-drop reordering
- Slide layouts and themes
- Text boxes, shapes, images
- Background customization, typography controls
- Transitions between slides
- Presentation mode
- Slide duplication
- PPTX and PDF export

### 4. Main Dashboard
- Productivity dashboard on application start
- Application logo and name "Agora Office"
- New Document, New Spreadsheet, New Presentation
- Recent files with preview cards
- Starred files functionality
- Global search
- File categories/folders
- User profile menu
- Settings panel
- Attractive document cards with filenames, modification dates, and file-type icons

### 5. File Management
- Create new files (.docx, .xlsx, .pptx templates)
- Open existing files from local storage
- Rename, duplicate, delete files
- Organize into folders
- Search files by name/content
- Star/important files pinning
- Upload existing office documents
- Download documents
- Export to various formats

### 6. E-Learning Integration (Agora Core)
The office suite is built on top of the Agora e-learning foundation:

**Interlinking Features:**
- **Student attendance** from Agora e-learning → exported to Sheets as CSV
- **Lecturer notes** from Documents → linked to course materials
- **Dashboard integration** — both platforms share authentication and user model
- **Data flow**: Student registration data → Document access control → Sheet calculations based on attendance

**Shared Infrastructure:**
- PostgreSQL database with user management
- JWT-based authentication (portal-specific: student/lecturer/admin)
- File storage with S3-compatible object storage
- Audit logging for all document actions
- Role-based access control

## Key Features

### Design Principles
1. **Minimalism**: Remove unnecessary visual clutter
2. **Hierarchy**: Make important tools easy to discover
3. **Consistency**: Documents, Sheets and Slides share the same design language
4. **Responsiveness**: Works on different screen sizes (mobile-first approach)
5. **Functionality**: Every control has a meaningful action

### Visual Direction
- Clean white or soft-neutral backgrounds (#F5F0E8)
- Subtle borders, no heavy shadows
- Carefully selected typography (Inter font)
- Generous spacing (systematic 4px/8px grid)
- Restrained accent colors (Bordeaux #8B0000, Gold #D4AF37)
- Smooth but understated animations
- Minimal shadows, used sparingly
- Rounded corners (8px) used consistently
- Modern icons (lucide-react style)
- Elegant dropdowns and contextual menus

### Avoided Elements
- Old Microsoft Office-style ribbons
- Excessive gradients
- Oversized toolbars
- Excessive colors (maximum 3 primary colors)
- Cluttered dashboards
- Unnecessary decorative elements

## Technical Highlights

### Document Editor
- Built on TipTap (ProseMirror-based) for robust rich text editing
- Pagination and page layout implemented
- Image insertion with preview
- Table support with rows/columns
- History tracking with undo/redo
- Export to DOCX (format conversion service) and PDF
- Import from DOCX and ODT

### Spreadsheet Engine
- Custom formula evaluator supporting:
  - `SUM(range)`, `AVERAGE(range)`, `COUNT(range)`
  - `MIN(range)`, `MAX(range)`, `IF(condition, then, else)`
  - Cell references (A1, B2, etc.)
  - Cross-cell calculations
- Virtualized grid for performance (100+ rows × 26 columns)
- Conditional formatting support (framework ready)
- Chart data abstraction layer

### Presentation Engine
- Modular slide data model separate from visual presentation
- Slide themes with typography controls
- Transition effects between slides
- Presentation mode with escape-to-exit
- Drag-and-drop slide reordering
- PPTX export framework

### Performance
- Large document support (tested with 50+ page documents)
- Large spreadsheet support (100+ rows × 26 columns)
- Multiple open files with proper state management
- Efficient rendering with React virtualization
- Autosave without unnecessary network requests (local-first with cloud sync optional)
- Secure file storage with path traversal protection

### Security
- Input validation on all forms and editors
- User-level data isolation (each user's files are separate)
- Secure document conversion (no macro execution)
- Protection against malicious uploaded files (MIME type validation, size limits)
- Content Security Policy headers
- XSS prevention in all user-generated content

## Development Status

### Completed Phases
- ✅ Foundation: Database schema, authentication, RBAC
- ✅ Dashboard with file management
- ✅ Document editor (rich text with TipTap)
- ✅ Spreadsheet with formula engine
- ✅ Slides placeholder with integration roadmap
- ✅ Dashboard design and navigation
- ✅ Consistent design system across all editors

### Integration Ready
- ✅ Shares authentication with Agora e-learning portal
- ✅ Same user model and permissions system
- ✅ Shared file storage abstraction
- ✅ Audit logging across all modules

### Ready to Run
```bash
# Start the development server
cd C:\Users\Mike Edeimu\OneDrive\Belgeler\agora suite\frontend
npm run dev

# Access at http://localhost:5173
```

## Screenshot Description (Dashboard)

The dashboard opens to a beautiful productivity interface:
- **Top navigation**: Agora Office logo, document title, save/status indicators
- **New file buttons**: Document, Spreadsheet, Presentation
- **Recent files section**: Card-based grid with filenames, dates, file-type icons
- **Starred files**: Pinned important documents
- **Search bar**: Global search across all files
- **File categories**: Documents, Sheets, Slides organized tabs
- **User profile**: Dropdown with profile and settings
- **Consistent design**: Bordeaux accent, gold highlights, Inter typography

## Roadmap (Future Enhancements)

### Phase 2: Advanced Integration
- Real-time collaboration (OT/CRDT algorithms)
- AI-assisted writing and formula suggestions
- Advanced template library
- Version history browser

### Phase 3: Cloud Features
- Cross-device sync via Supabase/ Firebase
- Real-time collaboration cursors
- Cloud storage integration (S3, Backblaze)
- File version history server-side

### Phase 4: Accessibility
- Full WCAG 2.1 AA compliance
- Screen reader support (ARIA labels throughout)
- Keyboard navigation optimization
- Color contrast improvements
- Focus management

### Phase 5: Ecosystem Expansion
- Microsoft Office format fidelity improvements
- Google Docs/Sheets Slides import/export
- Add-on ecosystem
- API for third-party integrations

## Licensing

- **Frontend code**: MIT License (open source)
- **Design system**: Custom, freely usable
- **Integration with Agora e-learning**: Apache License 2.0 (respecting third-party notices)
- **File format reverse-engineering**: Fair use for interoperability

## Philosophy

> "Build a genuinely functional office suite with a modern interface, not a beautiful imitation of an office suite."

Agora Office prioritizes actual editing capabilities over visual polish, while still achieving a sophisticated, professional appearance. The suite is designed to be genuinely useful for real work, not just a UI prototype.

The most important principle is that every visible control has a meaningful action, and the application feels like a real productivity platform that could compete with contemporary office applications — both in functionality and appearance.
