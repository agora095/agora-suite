import { Suspense, useEffect, useRef, useState } from 'react'
import { Icon } from './components/icons'
import { newAttendanceSheet, newFile, uid } from './lib/storage'
import { parseCSV, coordsToRef } from './lib/formula'
import type { EngineHealth } from './lib/engine'
import type { DocData, FileKind, OfficeFile, SaveState, SheetData, SlidesData } from './types'
import {
  adapterGateway,
  moduleGateway,
  type EngineAdapter,
  type RepositoryAdapter,
} from './core/gateway'
import './modules'

const repository = adapterGateway.require<RepositoryAdapter>('repository')
const engineService = adapterGateway.require<EngineAdapter>('engine')
const Home = moduleGateway.home()

export default function App() {
  // The portal passes the signed-in lecturer's name on the embed URL so the
  // workspace greets the right person instead of a hardcoded demo name.
  const viewerName =
    new URLSearchParams(window.location.search).get('name')?.trim() || 'Dr. Ada'
  const [files, setFiles] = useState<OfficeFile[]>([])
  const [openId, setOpenId] = useState<string | null>(null)
  const loadedRef = useRef(false)
  const [saveState, setSaveState] = useState<SaveState>('saved')
  const [toastMsg, setToastMsg] = useState<string | null>(null)
  const [engine, setEngine] = useState<EngineHealth | null>(null)
  const [engineChecked, setEngineChecked] = useState(false)
  const toastTimer = useRef<number | undefined>(undefined)
  const saveTimer = useRef<number | undefined>(undefined)

  const openFile = openId ? files.find((f) => f.id === openId) ?? null : null
  const Editor = openFile ? moduleGateway.editorFor(openFile.kind) : null

  async function refreshEngine() {
    const health = await engineService.health()
    setEngine(health)
    setEngineChecked(true)
    return health
  }

  useEffect(() => {
    void refreshEngine()
    const timer = window.setInterval(() => { void refreshEngine() }, 30000)
    return () => window.clearInterval(timer)
  }, [])

  // Hydrate from the storage repository (localStorage now, API later).
  useEffect(() => {
    let alive = true
    void repository
      .load()
      .then((loaded) => {
        if (!alive) return
        loadedRef.current = true
        setFiles((current) => (current.length ? current : loaded))
      })
      .catch((error) => console.error('Agora: load failed', error))
    return () => { alive = false }
  }, [])

  useEffect(() => {
    return () => {
      window.clearTimeout(toastTimer.current)
      window.clearTimeout(saveTimer.current)
    }
  }, [])

  function toast(message: string) {
    setToastMsg(message)
    window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToastMsg(null), 2400)
  }

  function persist(next: OfficeFile[]) {
    setFiles(next)
    void repository.save(next).catch((error) => console.error('Agora: save failed', error))
  }

  function create(kind: FileKind) {
    const file = newFile(kind)
    persist([file, ...files])
    setOpenId(file.id)
    setSaveState('saved')
    toast(`${moduleGateway.forKind(kind)?.name ?? 'File'} created`)
  }

  function createAttendance() {
    const existing = files.find((f) => f.name === 'CSC 301 — Attendance')
    if (existing) {
      setOpenId(existing.id)
      toast('Opened CSC 301 attendance sheet')
      return
    }
    const file = newAttendanceSheet()
    persist([file, ...files])
    setOpenId(file.id)
    setSaveState('saved')
    toast('Attendance sheet created from Agora · 12 students, 75% threshold')
  }

  function updateOpenFile(data: DocData | SheetData | SlidesData) {
    if (!openId) return
    setSaveState('saving')
    setFiles((prev) => {
      const next = prev.map((f) =>
        f.id === openId ? { ...f, data, updatedAt: Date.now() } : f,
      )
      window.clearTimeout(saveTimer.current)
      saveTimer.current = window.setTimeout(() => {
        void repository.save(next).catch((error) => console.error('Agora: save failed', error))
        setSaveState('saved')
      }, 500)
      return next
    })
  }

  function backToDashboard() {
    window.clearTimeout(saveTimer.current)
    void repository.save(files).catch((error) => console.error('Agora: save failed', error))
    setSaveState('saved')
    setOpenId(null)
  }

  function renameFile(id: string, name: string) {
    persist(files.map((f) => (f.id === id ? { ...f, name, updatedAt: Date.now() } : f)))
    toast('Renamed')
  }

  function toggleStar(id: string) {
    persist(files.map((f) => (f.id === id ? { ...f, starred: !f.starred } : f)))
  }

  function deleteFile(id: string) {
    persist(files.filter((f) => f.id !== id))
    if (openId === id) setOpenId(null)
    toast('File deleted')
  }

  function duplicateFile(id: string) {
    const source = files.find((f) => f.id === id)
    if (!source) return
    const copy: OfficeFile = {
      ...source,
      id: uid(),
      name: `${source.name} copy`,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      starred: false,
      data: JSON.parse(JSON.stringify(source.data)),
    }
    persist([copy, ...files])
    toast('File duplicated')
  }

  function sanitizeImportedHtml(html: string): string {
    const parsed = new DOMParser().parseFromString(html, 'text/html')
    parsed.querySelectorAll('script,style,meta,link,base').forEach((node) => node.remove())
    parsed.querySelectorAll('*').forEach((element) => {
      for (const attr of Array.from(element.attributes)) {
        if (/^on/i.test(attr.name)) element.removeAttribute(attr.name)
        if (attr.name === 'href' && attr.value.trim().toLowerCase().startsWith('javascript:')) {
          element.removeAttribute(attr.name)
        }
      }
    })
    return parsed.body.innerHTML || '<p></p>'
  }

  function rowsToTab(rows: string[][], name: string) {
    const cells: Record<string, string> = {}
    rows.forEach((row, r) => row.forEach((value, c) => {
      if (value !== '') cells[coordsToRef(r, c)] = value
    }))
    return {
      id: uid(),
      name: name.slice(0, 31) || 'Sheet 1',
      cells,
      styles: {},
      colWidths: Array.from({ length: Math.max(6, rows[0]?.length ?? 6) }, () => 130),
      rowCount: Math.max(60, rows.length + 10),
      colCount: Math.max(6, rows[0]?.length ?? 6),
    }
  }

  function openNew(file: OfficeFile, message: string) {
    persist([file, ...files])
    setOpenId(file.id)
    setSaveState('saved')
    toast(message)
  }

  async function importFile(file: File) {
    const lower = file.name.toLowerCase()
    const stem = file.name.replace(/\.[^.]+$/, '')
    try {
      if (lower.endsWith('.csv')) {
        const rows = parseCSV(await file.text())
        if (!rows.length) { toast('That CSV is empty'); return }
        const sheet = newFile('sheet', stem)
        sheet.data = { sheets: [rowsToTab(rows, stem)], activeSheet: 0 }
        openNew(sheet, `Imported ${rows.length} rows from CSV`)
        return
      }
      if (lower.endsWith('.html') || lower.endsWith('.htm')) {
        const text = await file.text()
        const doc = newFile('doc', stem)
        doc.data = { html: sanitizeImportedHtml(text) }
        openNew(doc, 'HTML imported as a document')
        return
      }
      if (lower.endsWith('.json')) {
        const parsed = JSON.parse(await file.text())
        if (!parsed || !Array.isArray(parsed.slides)) { toast('JSON does not contain slides'); return }
        const deck = newFile('slides', stem)
        deck.data = { slides: parsed.slides, theme: parsed.theme ?? 'paper' }
        openNew(deck, 'Presentation imported')
        return
      }
      if (['.docx', '.odt', '.doc', '.rtf'].some((ext) => lower.endsWith(ext))) {
        if (!engine?.engine.available) {
          toast('DOCX/ODT import needs the OpenOffice engine. Open “Engine” in the header for setup.')
          return
        }
        toast('Converting with ' + engine.engine.name + '…')
        const html = await engineService.importDocumentToHtml(file)
        const doc = newFile('doc', stem)
        doc.data = { html: sanitizeImportedHtml(html) }
        openNew(doc, `${engine.engine.name} imported this document`)
        return
      }
      if (lower.endsWith('.xlsx')) {
        if (!engine) {
          toast('XLSX import needs the Agora Office Engine service on port 8100.')
          return
        }
        const workbook = await engineService.importWorkbook(file)
        const sheet = newFile('sheet', stem)
        sheet.data = { sheets: workbook.sheets, activeSheet: workbook.activeSheet ?? 0 }
        openNew(sheet, `Imported ${workbook.sheets.length} sheet${workbook.sheets.length === 1 ? '' : 's'} from XLSX`)
        return
      }
      if (lower.endsWith('.ods')) {
        if (!engine?.engine.available) {
          toast('ODS import needs the OpenOffice engine. Open “Engine” for setup.')
          return
        }
        const csvBlob = await engineService.convert(file, 'csv')
        const rows = parseCSV(await csvBlob.text())
        const sheet = newFile('sheet', stem)
        sheet.data = { sheets: [rowsToTab(rows, stem)], activeSheet: 0 }
        openNew(sheet, 'ODS imported as values (formulas are flattened by CSV conversion)')
        return
      }
      if (lower.endsWith('.pptx')) {
        if (!engine) {
          toast('PPTX import needs the Agora Office Engine service on port 8100.')
          return
        }
        const deck = await engineService.importPresentation(file)
        const presentation = newFile('slides', deck.name || stem)
        presentation.data = { slides: deck.slides, theme: deck.theme ?? 'paper' }
        openNew(presentation, `Imported ${deck.slides.length} slides from PPTX`)
        return
      }
      if (lower.endsWith('.odp')) {
        toast('Editable ODP import is not available. Use PPTX, or export ODP to PDF/PPTX first.')
        return
      }
      toast('Supported imports: DOCX, ODT, XLSX, PPTX, CSV, HTML, JSON')
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Could not import that file')
    }
  }

  return (
    <>
      {openFile && Editor ? (
        <Suspense
          fallback={
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', color: 'var(--muted)', fontSize: 14 }}>
              Opening editor…
            </div>
          }
        >
          <Editor
            key={openFile.id}
            file={openFile}
            saveState={saveState}
            engine={engine}
            onChange={updateOpenFile}
            onBack={backToDashboard}
            onRename={(name) => renameFile(openFile.id, name)}
            toast={toast}
          />
        </Suspense>
      ) : Home ? (
        <Home
          files={files}
          viewerName={viewerName}
          engine={engine}
          engineChecked={engineChecked}
          onRefreshEngine={refreshEngine}
          onCreate={create}
          onCreateAttendance={createAttendance}
          onOpen={setOpenId}
          onStar={toggleStar}
          onDelete={deleteFile}
          onDuplicate={duplicateFile}
          onRename={renameFile}
          onImportFile={importFile}
          toast={toast}
        />
      ) : null}

      {toastMsg && (
        <div className="toast" role="status" aria-live="polite">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <Icon name="check" size={14} /> {toastMsg}
          </span>
        </div>
      )}
    </>
  )
}
