import type { SheetData, SheetTab, Slide, SlidesData, Theme } from '../types'

/**
 * Client for the Agora Office Engine (office-engine/app.py).
 *
 * The engine is optional. Native XLSX/PPTX endpoints work without a local
 * OpenOffice binary; document conversion and PDF/ODF need one.
 */
export const ENGINE_URL =
  (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_ENGINE_URL ??
  'http://localhost:8100'

export interface EngineHealth {
  ok: boolean
  service: string
  version: string
  engine: {
    available: boolean
    name: string
    version: string
    path: string | null
    error: string
  }
  capabilities: {
    convert: string[]
    import: string[]
    export: string[]
    native: { xlsx: boolean; pptx: boolean }
  }
  limits: { maxUploadMB: number; timeoutSeconds: number }
}

export async function fetchEngineHealth(timeoutMs = 2500): Promise<EngineHealth | null> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const response = await fetch(`${ENGINE_URL}/health`, { signal: controller.signal })
    if (!response.ok) return null
    return (await response.json()) as EngineHealth
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

async function errorMessage(response: Response): Promise<string> {
  try {
    const body = await response.json()
    return body.error ?? body.detail ?? `Engine error ${response.status}`
  } catch {
    return `Engine error ${response.status}`
  }
}

async function postFile(path: string, file: File, extra?: Record<string, string>): Promise<Blob> {
  const form = new FormData()
  form.append('file', file)
  for (const [key, value] of Object.entries(extra ?? {})) form.append(key, value)
  const response = await fetch(`${ENGINE_URL}${path}`, { method: 'POST', body: form })
  if (!response.ok) throw new Error(await errorMessage(response))
  return response.blob()
}

async function postJson(path: string, payload: unknown): Promise<Blob> {
  const response = await fetch(`${ENGINE_URL}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!response.ok) throw new Error(await errorMessage(response))
  return response.blob()
}

// ---------------------------------------------------------------------------
// Documents
// ---------------------------------------------------------------------------
export async function convertDocument(file: File, target: string): Promise<Blob> {
  return postFile('/convert', file, { target })
}

export async function htmlFileTo(html: string, name: string, target: string): Promise<Blob> {
  const safe = name.replace(/[^\w .-]+/g, '_').trim() || 'document'
  const file = new File([html], `${safe}.html`, { type: 'text/html' })
  return convertDocument(file, target)
}

export async function importDocumentToHtml(file: File): Promise<string> {
  const blob = await postFile('/convert-to-html', file)
  return blob.text()
}

// ---------------------------------------------------------------------------
// Sheets
// ---------------------------------------------------------------------------
export async function importWorkbook(file: File): Promise<{ sheets: SheetTab[]; activeSheet: number }> {
  const response = await fetch(`${ENGINE_URL}/import/xlsx`, { method: 'POST', body: formWith(file) })
  if (!response.ok) throw new Error(await errorMessage(response))
  return response.json()
}

export async function exportWorkbook(data: SheetData, name: string): Promise<Blob> {
  return postJson('/export/xlsx', {
    name,
    sheets: data.sheets ?? [
      {
        id: 'sheet-1',
        name: 'Sheet 1',
        cells: data.cells ?? {},
        styles: data.styles ?? {},
        colWidths: data.colWidths ?? [],
        rowCount: data.rowCount ?? 60,
        colCount: data.colCount ?? 10,
      },
    ],
    activeSheet: data.activeSheet ?? 0,
  })
}

export async function importSpreadsheetCsv(file: File): Promise<string> {
  const blob = await postFile('/convert', file, { target: 'csv' })
  return blob.text()
}

export async function exportSheetAsOds(csv: string, name: string): Promise<Blob> {
  const safe = name.replace(/[^\w .-]+/g, '_').trim() || 'workbook'
  const file = new File([csv], `${safe}.csv`, { type: 'text/csv' })
  return convertDocument(file, 'ods')
}

// ---------------------------------------------------------------------------
// Slides
// ---------------------------------------------------------------------------
export async function importPresentation(file: File): Promise<{ slides: Slide[]; theme: Theme; name: string }> {
  const response = await fetch(`${ENGINE_URL}/import/pptx`, { method: 'POST', body: formWith(file) })
  if (!response.ok) throw new Error(await errorMessage(response))
  return response.json()
}

export async function exportPresentation(data: SlidesData, name: string): Promise<Blob> {
  return postJson('/export/pptx', { name, theme: data.theme, slides: data.slides })
}

function formWith(file: File): FormData {
  const form = new FormData()
  form.append('file', file)
  return form
}

// ---------------------------------------------------------------------------
// Download helper
// ---------------------------------------------------------------------------
export function downloadBlob(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  document.body.removeChild(anchor)
  setTimeout(() => URL.revokeObjectURL(url), 1500)
}

export function engineLabel(health: EngineHealth | null): string {
  if (!health) return 'Engine offline'
  if (!health.engine.available) return 'Engine · no soffice'
  return health.engine.name.replace('Apache ', '') + ' ' + health.engine.version.replace(/^.*?(\d[\w.]*).*$/, '$1')
}
