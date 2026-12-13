import type { FileKind, OfficeFile } from '../types'

/**
 * Schema version for the persisted workspace.
 *
 * Bump this whenever the shape of `OfficeFile` changes in a way that needs a
 * migration. `migrateFile` is the single place that upgrades an older file to
 * the current shape, so data written by any previous build keeps loading.
 */
export const SCHEMA_VERSION = 2

const KEY = 'agora-office-files-v1'

export function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36)
}

interface PersistedPayload {
  version: number
  files: OfficeFile[]
}

/**
 * Bring a persisted file up to the current schema.
 *
 * Each `if` is a forward migration step. Steps must be idempotent and safe to
 * run on an already-current file, because we cannot always tell which version
 * a stored file came from.
 */
function migrateFile(raw: OfficeFile): OfficeFile {
  const file = raw as Partial<OfficeFile> & { data?: unknown }
  const now = Date.now()
  const migrated: OfficeFile = {
    id: file.id ?? uid(),
    kind: (file.kind ?? 'doc') as FileKind,
    name: file.name ?? 'Untitled',
    createdAt: file.createdAt ?? now,
    updatedAt: file.updatedAt ?? now,
    starred: Boolean(file.starred),
    data: (file.data ?? {}) as OfficeFile['data'],
  }

  // v1 -> v2: documents gained page settings; older files had none.
  if (migrated.kind === 'doc') {
    const data = migrated.data as { html?: unknown; settings?: unknown }
    if (typeof data.html !== 'string') data.html = '<p></p>'
    if (!data.settings) {
      data.settings = {
        margins: 'normal',
        orientation: 'portrait',
        paper: 'a4',
        header: '',
        footer: '',
        showPageNumbers: true,
      }
    }
  }

  return migrated
}

export function loadFiles(): OfficeFile[] {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    // Backward compatible: older builds stored a bare array.
    const files: unknown = Array.isArray(parsed)
      ? parsed
      : (parsed as PersistedPayload | null)?.files
    if (!Array.isArray(files)) return []
    return (files as OfficeFile[]).map(migrateFile)
  } catch {
    return []
  }
}

export function saveFiles(files: OfficeFile[]): void {
  try {
    const payload: PersistedPayload = { version: SCHEMA_VERSION, files }
    localStorage.setItem(KEY, JSON.stringify(payload))
  } catch (err) {
    console.error('Agora: could not save files', err)
  }
}

export function newFile(kind: FileKind, name?: string): OfficeFile {
  const now = Date.now()
  const base: OfficeFile = {
    id: uid(),
    kind,
    name: name ?? (kind === 'doc' ? 'Untitled document' : kind === 'sheet' ? 'Untitled spreadsheet' : 'Untitled presentation'),
    createdAt: now,
    updatedAt: now,
    starred: false,
    data: {} as OfficeFile['data'],
  }

  if (kind === 'doc') {
    base.data = {
      html: '<h1>Untitled document</h1><p>Start writing here…</p>',
      settings: {
        margins: 'normal',
        orientation: 'portrait',
        paper: 'a4',
        header: '',
        footer: '',
        showPageNumbers: true,
      },
    }
  } else if (kind === 'sheet') {
    base.data = {
      sheets: [
        {
          id: uid(),
          name: 'Sheet 1',
          cells: { A1: 'Item', B1: 'Amount' },
          styles: { A1: { bold: true }, B1: { bold: true } },
          colWidths: Array.from({ length: 10 }, () => 120),
          rowCount: 60,
          colCount: 10,
        },
      ],
      activeSheet: 0,
    }
  } else {
    base.data = {
      theme: 'paper',
      slides: [
        {
          id: uid(),
          title: 'Your presentation',
          body: 'Add your subtitle here',
          layout: 'title',
          bg: '#F7F5F0',
          color: '#1E1B16',
        },
      ],
    }
  }
  return base
}

export function newAttendanceSheet(): OfficeFile {
  const now = Date.now()
  const students = [
    ['CSC/2023/001', 'Ada Obi', 24, 23],
    ['CSC/2023/002', 'Bala Musa', 24, 20],
    ['CSC/2023/003', 'Chidi Eze', 24, 18],
    ['CSC/2023/004', 'Damilola Ade', 24, 15],
    ['CSC/2023/005', 'Emeka Nwosu', 24, 22],
    ['CSC/2023/006', 'Fatima Sani', 24, 24],
    ['CSC/2023/007', 'Grace Okon', 24, 19],
    ['CSC/2023/008', 'Hassan Bello', 24, 12],
    ['CSC/2023/009', 'Ibrahim Musa', 24, 21],
    ['CSC/2023/010', 'Joy Adeyemi', 24, 17],
    ['CSC/2023/011', 'Kemi Balogun', 24, 14],
    ['CSC/2023/012', 'Lagos Tunde', 24, 16],
  ]
  const cells: Record<string, string> = {
    A1: 'CSC 301 — Attendance (Semester 1)',
    A2: 'Matric', B2: 'Student', C2: 'Classes', D2: 'Present', E2: 'Attendance %', F2: 'Status',
  }
  const styles: Record<string, { bold?: boolean; italic?: boolean; align?: 'left' | 'center' | 'right'; format?: 'general' | 'number' | 'currency' | 'percent' }> = {
    A1: { bold: true },
    A2: { bold: true }, B2: { bold: true }, C2: { bold: true }, D2: { bold: true }, E2: { bold: true }, F2: { bold: true },
  }
  students.forEach(([matric, name, total, present], i) => {
    const r = i + 3
    cells[`A${r}`] = String(matric)
    cells[`B${r}`] = String(name)
    cells[`C${r}`] = String(total)
    cells[`D${r}`] = String(present)
    cells[`E${r}`] = `=D${r}/C${r}`
    cells[`F${r}`] = `=IF(E${r}<0.75,"AT RISK","OK")`
    styles[`E${r}`] = { format: 'percent', align: 'center' }
    styles[`F${r}`] = { align: 'center', bold: true }
  })
  cells['A17'] = 'Threshold 75% — imported from Agora attendance'
  styles['A17'] = { italic: true }
  cells['A18'] = 'Class summary'
  styles['A18'] = { bold: true }
  cells['A19'] = 'Average attendance'
  cells['B19'] = '=AVERAGE(E3:E14)'
  styles['B19'] = { format: 'percent', align: 'center' }
  cells['A20'] = 'Tip: sort column E to bring at-risk students to the top'

  return {
    id: uid(),
    kind: 'sheet',
    name: 'CSC 301 — Attendance',
    createdAt: now,
    updatedAt: now,
    starred: true,
    data: {
      sheets: [
        {
          id: uid(),
          name: 'CSC 301',
          cells,
          styles,
          colWidths: [120, 170, 90, 90, 110, 110],
          rowCount: 32,
          colCount: 6,
        },
      ],
      activeSheet: 0,
    },
  }
}

export function formatWhen(ts: number): string {
  const diff = Date.now() - ts
  const minutes = Math.floor(diff / 60000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} hr ago`
  const days = Math.floor(hours / 24)
  if (days === 1) return 'yesterday'
  if (days < 7) return `${days} days ago`
  return new Date(ts).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
}

export function download(filename: string, content: string | Blob, mime = 'text/plain'): void {
  const blob = typeof content === 'string' ? new Blob([content], { type: mime }) : content
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
