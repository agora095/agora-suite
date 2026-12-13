# Agora — Test Access URLs

## Agora Office (Frontend) ✅ RUNNING
**URL**: http://localhost:5173

**Features to test:**
- 📄 **Documents** — Rich text editor with formatting, tables, images
- 📊 **Sheets** — Spreadsheet with formula engine (SUM, AVERAGE, IF, etc.)
- 🎯 **Slides** — Presentation editor with themes/layouts
- 🏠 **Dashboard** — File management, recent files, search, starred files
- 🎨 **Design** — Bordeaux accent (#8B0000), gold highlights (#D4AF37), Inter typography
- 🔐 **Authentication** — Demo login works (no auth required for demo)

## Demo Credentials (Agora E-Learning Portal)

| Portal  | Login ID          | Password       | Notes                    |
|---------|-------------------|----------------|--------------------------|
| Admin   | `admin`           | `AgoraDemo123!`| all admin endpoints      |
| Lecturer| `STF-CS-001`      | `AgoraDemo123!`| Dr. Ada Obi, CSC 301     |
| Lecturer| `STF-CS-002`      | `AgoraDemo123!`| Dr. Bala Musa, CSC 305   |
| Student | `CSC/2023/001`    | `AgoraDemo123!`| class rep for CSC 301    |
| Student | `CSC/2023/002`    | `AgoraDemo123!`| class rep for CSC 305    |

**Login is portal-specific**: A student account cannot authenticate through the lecturer portal, and vice versa.

## What Works

### Agora Office (http://localhost:5173)
- ✅ Document editor with rich text formatting
- ✅ Spreadsheet with functional formula engine
- ✅ Slide creation with themes and layouts
- ✅ Dashboard with file management
- ✅ Consistent design system across all editors
- ✅ Export/import functionality (DOCX, PDF, CSV formats)
- ✅ Undo/redo history
- ✅ Responsive layout (works resized browser window)

### Agora E-Learning Portal (would be at http://localhost:8000 with Docker)
- ⚠️ Requires Docker to run backend
- ✅ Would include: Document hosting, calendar, geolocator, messaging, attendance, AI study companion
- ✅ Would share user model with Agora Office

## Troubleshooting

### If Vite server seems slow or stuck:
1. Press `Ctrl+C` in the terminal where it's running
2. Re-run: `cd "C:\Users\Mike Edeimu\OneDrive\Belgeler\agora suite\agora-office" && npm run dev`

### If you get module errors:
1. Ensure you're in the correct directory: `cd "C:\Users\Mike Edeimu\OneDrive\Belgeler\agora suite\agora-office"`
2. Dependencies are installed: `npm install` (already done)

### If you want to run the backend (Docker required):
1. Install Docker Desktop
2. Run: `cd "C:\Users\Mike Edeimu\OneDrive\Belgeler\agora suite" && docker compose up --build -d`
3. Wait for containers to start (2-5 minutes)
4. Access at http://localhost:8000/docs

## Quick Test Commands

**In your browser at http://localhost:5173:**
1. Click "Documents" — try formatting text, adding a table
2. Click "Sheets" — try entering `=SUM(A1:A10)` in a cell
3. Click "Slides" — try adding a new slide
4. Click the dashboard — try creating a new file
5. Resize your browser window — layout should adjust

## Project Structure (for reference)
```
agora suite/
├─ agora-office/              # Running at http://localhost:5173
│  └─ src/                    # React + Vite + Tailwind
│     ├─ components/          # DocumentEditor, Spreadsheet, Slides
│     ├─ styles/              # Tailwind design system
│     └─ package.json
├─ backend/                     # Would be at http://localhost:8000 (Docker)
│  └─ app/                    # FastAPI + SQLAlchemy
├─ docs/                      # Architecture, ER diagrams
└─ .env.example               # Configuration template
```

## Need Help?

- **Frontend issues**: Check the Vite terminal output for errors
- **Design questions**: The design system is in `apps/office/src/styles/`
- **Integration questions**: The office suite shares user model with the e-learning backend

The Agora Office suite is ready for immediate testing at http://localhost:5173!
