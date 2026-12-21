import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Icon } from '../../../components/icons'
import type {
  ConditionalOp, ConditionalRule, Merge, OfficeFile, SaveState, SheetData, SheetStyle, SheetTab,
} from '../../../types'
import {
  coordsToRef, evaluateSheet, formatValue, indexToCol, parseCSV, refToCoords, shiftFormula, toCSV,
} from '../../../lib/formula'
import { download, uid } from '../../../lib/storage'
import type { EngineHealth } from '../../../lib/engine'
import { adapterGateway, type EngineAdapter } from '../../../core/gateway'

const engineService = adapterGateway.require<EngineAdapter>('engine')

interface Props {
  file: OfficeFile
  saveState: SaveState
  engine: EngineHealth | null
  onChange: (data: SheetData) => void
  onBack: () => void
  onRename: (name: string) => void
  toast: (message: string) => void
}

const RISK = 'AT RISK'
const DEFAULT_COLS = 10
const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value))
const clamp = (n: number, max: number) => Math.max(0, Math.min(max, n))

function defaultColWidths(count: number): number[] {
  return Array.from({ length: count }, () => 120)
}

function normalize(data: SheetData): SheetTab[] {
  if (data.sheets && data.sheets.length) return data.sheets
  return [{
    id: 'legacy-sheet',
    name: 'Sheet 1',
    cells: data.cells ?? {},
    styles: data.styles ?? {},
    colWidths: data.colWidths ?? defaultColWidths(data.colCount ?? DEFAULT_COLS),
    rowCount: data.rowCount ?? 60,
    colCount: data.colCount ?? DEFAULT_COLS,
  }]
}

function parseRef(ref: string): { r: number; c: number } | null {
  const pos = refToCoords(ref.toUpperCase())
  return pos ? { r: pos.row, c: pos.col } : null
}

interface Rect { r1: number; c1: number; r2: number; c2: number }

export function SheetEditor({ file, saveState, engine, onChange, onBack, onRename, toast }: Props) {
  const data = file.data as SheetData
  const tabs = normalize(data)
  const [active, setActive] = useState(() => clamp(data.activeSheet ?? 0, tabs.length - 1))
  const activeIndex = clamp(active, tabs.length - 1)
  const tab = tabs[activeIndex]

  const [anchor, setAnchor] = useState({ r: 0, c: 0 })
  const [focus, setFocus] = useState({ r: 0, c: 0 })
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const [titleDraft, setTitleDraft] = useState(file.name)
  const [showChart, setShowChart] = useState(false)
  const [chartType, setChartType] = useState<'bar' | 'line'>('bar')
  const [chartRange, setChartRange] = useState<Rect | null>(null)
  const [colWidth, setColWidth] = useState(120)
  const [filterOpen, setFilterOpen] = useState(false)
  const [filterValue, setFilterValue] = useState('')
  const [cfOpen, setCfOpen] = useState(false)
  const [cfOp, setCfOp] = useState<ConditionalOp>('>')
  const [cfValue, setCfValue] = useState('')
  const [cfColor, setCfColor] = useState('#f6e6a8')
  const [cfRuleType, setCfRuleType] = useState<'solid' | 'colorScale' | 'dataBar'>('solid')
  const [histTick, setHistTick] = useState(0)
  const [exportOpen, setExportOpen] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const fileInput = useRef<HTMLInputElement>(null)
  const wrapRef = useRef<HTMLDivElement>(null)
  const clipboard = useRef<{ origin: { r: number; c: number }; rows: string[][] } | null>(null)
  const undoStack = useRef<SheetTab[][]>([])
  const redoStack = useRef<SheetTab[][]>([])

  const computed = useMemo(() => evaluateSheet(tab.cells), [tab.cells])
  const rect: Rect = {
    r1: Math.min(anchor.r, focus.r), r2: Math.max(anchor.r, focus.r),
    c1: Math.min(anchor.c, focus.c), c2: Math.max(anchor.c, focus.c),
  }
  const rectSize = (rect.r2 - rect.r1 + 1) * (rect.c2 - rect.c1 + 1)
  const anchorRef = coordsToRef(anchor.r, anchor.c)
  const rawAnchor = tab.cells[anchorRef] ?? ''
  const rangeLabel = rectSize > 1 ? `${coordsToRef(rect.r1, rect.c1)}:${coordsToRef(rect.r2, rect.c2)}` : anchorRef

  useEffect(() => { setTitleDraft(file.name) }, [file.name])

  useEffect(() => {
    setAnchor({ r: 0, c: 0 })
    setFocus({ r: 0, c: 0 })
    setEditing(false)
  }, [activeIndex])

  // ------------------------------------------------------------------ history
  function commitTabs(nextTabs: SheetTab[], snapshot = true) {
    if (snapshot) {
      undoStack.current.push(clone(tabs))
      if (undoStack.current.length > 80) undoStack.current.shift()
      redoStack.current = []
    }
    onChange({ ...data, sheets: nextTabs, activeSheet: activeIndex })
    setHistTick((t) => t + 1)
  }

  function mutateTab(patch: Partial<SheetTab>, snapshot = true) {
    commitTabs(tabs.map((t, i) => (i === activeIndex ? { ...t, ...patch } : t)), snapshot)
  }

  function undo() {
    const prev = undoStack.current.pop()
    if (!prev) { toast('Nothing to undo'); return }
    redoStack.current.push(clone(tabs))
    onChange({ ...data, sheets: prev, activeSheet: clamp(activeIndex, prev.length - 1) })
    setActive(clamp(activeIndex, prev.length - 1))
    setHistTick((t) => t + 1)
  }

  function redo() {
    const next = redoStack.current.pop()
    if (!next) { toast('Nothing to redo'); return }
    undoStack.current.push(clone(tabs))
    onChange({ ...data, sheets: next, activeSheet: clamp(activeIndex, next.length - 1) })
    setActive(clamp(activeIndex, next.length - 1))
    setHistTick((t) => t + 1)
  }

  void histTick

  // ------------------------------------------------------------------ values
  function cellRaw(r: number, c: number): string {
    return tab.cells[coordsToRef(r, c)] ?? ''
  }

  function cellDisplay(r: number, c: number): string {
    const ref = coordsToRef(r, c)
    const value = computed[ref]
    if (value === undefined) return ''
    return formatValue(value, tab.styles[ref]?.format)
  }

  function setCell(r: number, c: number, raw: string, cells = tab.cells): Record<string, string> {
    const next = { ...cells }
    const ref = coordsToRef(r, c)
    if (raw === '') delete next[ref]
    else next[ref] = raw
    return next
  }

  function startEditing(initial?: string) {
    setDraft(initial !== undefined ? initial : rawAnchor)
    setEditing(true)
  }

  function commitEditing(move: 'down' | 'right' | 'none' = 'down') {
    const cells = setCell(anchor.r, anchor.c, draft)
    mutateTab({ cells })
    setEditing(false)
    if (move === 'down') moveActive(1, 0)
    if (move === 'right') moveActive(0, 1)
  }

  function moveActive(dr: number, dc: number, extend = false) {
    if (extend) {
      setFocus((f) => ({ r: clamp(f.r + dr, tab.rowCount - 1), c: clamp(f.c + dc, tab.colCount - 1) }))
    } else {
      const nr = clamp(anchor.r + dr, tab.rowCount - 1)
      const nc = clamp(anchor.c + dc, tab.colCount - 1)
      setAnchor({ r: nr, c: nc })
      setFocus({ r: nr, c: nc })
    }
  }

  // ------------------------------------------------------------------ range
  function refsInRect(): string[] {
    const refs: string[] = []
    for (let r = rect.r1; r <= rect.r2; r++) {
      for (let c = rect.c1; c <= rect.c2; c++) refs.push(coordsToRef(r, c))
    }
    return refs
  }

  function styleRange(patch: Partial<SheetStyle>) {
    const styles = { ...tab.styles }
    for (const ref of refsInRect()) styles[ref] = { ...(styles[ref] ?? {}), ...patch }
    mutateTab({ styles })
  }

  function clearRange() {
    const cells = { ...tab.cells }
    const styles = { ...tab.styles }
    for (const ref of refsInRect()) { delete cells[ref]; delete styles[ref] }
    mutateTab({ cells, styles })
  }

  // ------------------------------------------------------------------ clipboard
  function copyRange() {
    const rows: string[][] = []
    for (let r = rect.r1; r <= rect.r2; r++) {
      const row: string[] = []
      for (let c = rect.c1; c <= rect.c2; c++) row.push(cellRaw(r, c))
      rows.push(row)
    }
    clipboard.current = { origin: { r: rect.r1, c: rect.c1 }, rows }
    const text = rows.map((row) => row.join('\t')).join('\n')
    navigator.clipboard?.writeText(text).catch(() => {})
    toast(`Copied ${coordsToRef(rect.r1, rect.c1)}:${coordsToRef(rect.r2, rect.c2)}`)
  }

  function cutRange() {
    copyRange()
    clearRange()
  }

  function pasteRows(rows: string[][], origin: { r: number; c: number } | null, shift: boolean) {
    if (!rows.length) return
    const cells = { ...tab.cells }
    const dest = { r: anchor.r, c: anchor.c }
    rows.forEach((row, dr) => {
      row.forEach((raw, dc) => {
        const r = dest.r + dr
        const c = dest.c + dc
        if (r >= tab.rowCount || c >= tab.colCount) return
        let value = raw
        if (shift && origin && value.startsWith('=')) {
          value = shiftFormula(value, dest.r - origin.r, dest.c - origin.c)
        }
        const ref = coordsToRef(r, c)
        if (value === '') delete cells[ref]
        else cells[ref] = value
      })
    })
    mutateTab({ cells })
    setFocus({ r: clamp(dest.r + rows.length - 1, tab.rowCount - 1), c: clamp(dest.c + (rows[0]?.length ?? 1) - 1, tab.colCount - 1) })
    toast('Pasted')
  }

  function pasteClipboard() {
    if (!clipboard.current) { toast('Nothing copied in this sheet'); return }
    pasteRows(clipboard.current.rows, clipboard.current.origin, true)
  }

  function handlePasteEvent(e: React.ClipboardEvent) {
    if (editing) return
    const text = e.clipboardData.getData('text/plain')
    if (!text) return
    e.preventDefault()
    const rows = text.replace(/\r/g, '').split('\n').map((line) => line.split('\t'))
    if (rows.length && rows[rows.length - 1].length === 1 && rows[rows.length - 1][0] === '') rows.pop()
    pasteRows(rows, null, false)
  }

  // ------------------------------------------------------------------ keyboard
  function onKeyDown(e: React.KeyboardEvent) {
    const target = e.target as HTMLElement
    if (target.tagName === 'INPUT' || target.tagName === 'SELECT' || editing) return
    const mod = e.ctrlKey || e.metaKey
    if (mod) {
      const k = e.key.toLowerCase()
      if (k === 'c') { e.preventDefault(); copyRange(); return }
      if (k === 'x') { e.preventDefault(); cutRange(); return }
      if (k === 'v') { e.preventDefault(); pasteClipboard(); return }
      if (k === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); return }
      if (k === 'y') { e.preventDefault(); redo(); return }
      if (k === 'a') {
        e.preventDefault()
        const lastRow = Math.max(0, ...Object.keys(tab.cells).map((ref) => parseRef(ref)?.r ?? 0))
        setAnchor({ r: 0, c: 0 })
        setFocus({ r: lastRow, c: tab.colCount - 1 })
        return
      }
    }
    switch (e.key) {
      case 'ArrowDown': e.preventDefault(); moveActive(1, 0, e.shiftKey); break
      case 'ArrowUp': e.preventDefault(); moveActive(-1, 0, e.shiftKey); break
      case 'ArrowRight': e.preventDefault(); moveActive(0, 1, e.shiftKey); break
      case 'ArrowLeft': e.preventDefault(); moveActive(0, -1, e.shiftKey); break
      case 'Enter': e.preventDefault(); startEditing(); break
      case 'Tab': e.preventDefault(); moveActive(0, 1); break
      case 'Delete':
      case 'Backspace': e.preventDefault(); clearRange(); break
      case 'Escape': setFocus(anchor); break
      default:
        if (e.key.length === 1 && !mod && !e.altKey) {
          e.preventDefault()
          startEditing(e.key)
        }
    }
  }

  // ------------------------------------------------------------------ rows/cols
  function adjustTabForRow(at: number, delta: 1 | -1): Partial<SheetTab> {
    const cells: Record<string, string> = {}
    for (const [ref, raw] of Object.entries(tab.cells)) {
      const p = parseRef(ref)
      if (!p) continue
      if (delta === -1 && p.r === at) continue
      const nr = p.r >= at ? p.r + delta : p.r
      if (nr >= 0) cells[coordsToRef(nr, p.c)] = raw
    }
    const styles: Record<string, SheetStyle> = {}
    for (const [ref, style] of Object.entries(tab.styles)) {
      const p = parseRef(ref)
      if (!p) continue
      if (delta === -1 && p.r === at) continue
      const nr = p.r >= at ? p.r + delta : p.r
      if (nr >= 0) styles[coordsToRef(nr, p.c)] = style
    }
    const merges = (tab.merges ?? []).flatMap((m) => {
      if (delta === 1) {
        if (at <= m.r1) return [{ ...m, r1: m.r1 + 1, r2: m.r2 + 1 }]
        if (at <= m.r2) return [{ ...m, r2: m.r2 + 1 }]
        return [m]
      }
      if (at < m.r1) return [{ ...m, r1: m.r1 - 1, r2: m.r2 - 1 }]
      if (at <= m.r2) {
        if (m.r1 === m.r2) return []
        return [{ ...m, r2: Math.max(m.r1, m.r2 - 1) }]
      }
      return [m]
    })
    const rules = (tab.rules ?? []).flatMap((rule) => {
      if (delta === 1) {
        if (at <= rule.r1) return [{ ...rule, r1: rule.r1 + 1, r2: rule.r2 + 1 }]
        if (at <= rule.r2) return [{ ...rule, r2: rule.r2 + 1 }]
        return [rule]
      }
      if (at < rule.r1) return [{ ...rule, r1: rule.r1 - 1, r2: rule.r2 - 1 }]
      if (at <= rule.r2) return [{ ...rule, r2: Math.max(rule.r1, rule.r2 - 1) }]
      return [rule]
    }).filter((r) => r.r2 >= r.r1)
    const hiddenRows = (tab.hiddenRows ?? []).flatMap((r) => {
      if (r === at && delta === -1) return []
      return [r >= at ? r + delta : r]
    }).filter((r) => r >= 0)
    return {
      cells, styles, merges, rules, hiddenRows,
      rowCount: Math.max(5, tab.rowCount + delta),
    }
  }

  function adjustTabForCol(at: number, delta: 1 | -1): Partial<SheetTab> {
    const cells: Record<string, string> = {}
    for (const [ref, raw] of Object.entries(tab.cells)) {
      const p = parseRef(ref)
      if (!p) continue
      if (delta === -1 && p.c === at) continue
      const nc = p.c >= at ? p.c + delta : p.c
      if (nc >= 0) cells[coordsToRef(p.r, nc)] = raw
    }
    const styles: Record<string, SheetStyle> = {}
    for (const [ref, style] of Object.entries(tab.styles)) {
      const p = parseRef(ref)
      if (!p) continue
      if (delta === -1 && p.c === at) continue
      const nc = p.c >= at ? p.c + delta : p.c
      if (nc >= 0) styles[coordsToRef(p.r, nc)] = style
    }
    const merges = (tab.merges ?? []).flatMap((m) => {
      if (delta === 1) {
        if (at <= m.c1) return [{ ...m, c1: m.c1 + 1, c2: m.c2 + 1 }]
        if (at <= m.c2) return [{ ...m, c2: m.c2 + 1 }]
        return [m]
      }
      if (at < m.c1) return [{ ...m, c1: m.c1 - 1, c2: m.c2 - 1 }]
      if (at <= m.c2) {
        if (m.c1 === m.c2) return []
        return [{ ...m, c2: Math.max(m.c1, m.c2 - 1) }]
      }
      return [m]
    })
    const rules = (tab.rules ?? []).flatMap((rule) => {
      if (delta === 1) {
        if (at <= rule.c1) return [{ ...rule, c1: rule.c1 + 1, c2: rule.c2 + 1 }]
        if (at <= rule.c2) return [{ ...rule, c2: rule.c2 + 1 }]
        return [rule]
      }
      if (at < rule.c1) return [{ ...rule, c1: rule.c1 - 1, c2: rule.c2 - 1 }]
      if (at <= rule.c2) return [{ ...rule, c2: Math.max(rule.c1, rule.c2 - 1) }]
      return [rule]
    }).filter((r) => r.c2 >= r.c1)
    const colWidths = [...tab.colWidths]
    if (delta === 1) colWidths.splice(at, 0, colWidths[at] ?? 120)
    else if (colWidths.length > 1) colWidths.splice(at, 1)
    return {
      cells, styles, merges, rules, colWidths,
      colCount: Math.max(1, tab.colCount + delta),
    }
  }

  function insertRow(offset: 0 | 1) {
    mutateTab(adjustTabForRow(anchor.r + offset, 1))
    toast('Row inserted')
  }

  function deleteRowAt() {
    if (tab.rowCount <= 1) return
    mutateTab(adjustTabForRow(anchor.r, -1))
    toast('Row deleted')
  }

  function insertCol(offset: 0 | 1) {
    mutateTab(adjustTabForCol(anchor.c + offset, 1))
    toast('Column inserted')
  }

  function deleteColAt() {
    if (tab.colCount <= 1) return
    mutateTab(adjustTabForCol(anchor.c, -1))
    toast('Column deleted')
  }

  function applyWidth() {
    const width = Math.max(50, Math.min(400, colWidth))
    const colWidths = [...tab.colWidths]
    for (let c = rect.c1; c <= rect.c2; c++) colWidths[c] = width
    mutateTab({ colWidths })
    toast(`Column width set to ${width}px`)
  }

  // ------------------------------------------------------------------ merges
  function mergeCells() {
    if (rectSize < 2) { toast('Select two or more cells to merge'); return }
    const merges = (tab.merges ?? []).filter((m) =>
      m.r2 < rect.r1 || m.r1 > rect.r2 || m.c2 < rect.c1 || m.c1 > rect.c2)
    const merge: Merge = { id: uid(), ...rect }
    merges.push(merge)
    const cells = { ...tab.cells }
    for (let r = rect.r1; r <= rect.r2; r++) {
      for (let c = rect.c1; c <= rect.c2; c++) {
        if (r === rect.r1 && c === rect.c1) continue
        delete cells[coordsToRef(r, c)]
      }
    }
    mutateTab({ merges, cells })
    toast('Cells merged')
  }

  function unmergeCells() {
    const merge = (tab.merges ?? []).find((m) => m.r1 === anchor.r && m.c1 === anchor.c)
    if (!merge) { toast('Select the top-left cell of a merged range'); return }
    mutateTab({ merges: (tab.merges ?? []).filter((m) => m.id !== merge.id) })
    toast('Cells unmerged')
  }

  // ------------------------------------------------------------------ conditional rules
  function addRule() {
    if (!cfValue.trim()) { toast('Enter a comparison value'); return }
    const rule: ConditionalRule = {
      id: uid(),
      ...rect,
      op: cfOp,
      value: cfValue.trim(),
      bg: cfColor,
      color: '#5b2b12',
      type: cfRuleType,
    }
    mutateTab({ rules: [...(tab.rules ?? []), rule] })
    setCfOpen(false)
    toast('Conditional formatting applied')
  }

  // ------------------------------------------------------------------ helper: data bar style
  function applyDataBarStyle(
    tab: SheetTab,
    r: number,
    c: number,
    rule: ConditionalRule,
    style: SheetStyle,
  ): React.CSSProperties {
    const value = computed[coordsToRef(r, c)]
    const shown = cellDisplay(r, c)
    const num = typeof value === 'number' ? value : parseFloat(String(shown).replace(/[₦,%\s]/g, ''))
    const target = parseFloat(rule.value.replace(/[₦,%\s]/g, ''))
    let percent = 0
    if (rule.op === '>') { percent = num > target ? 100 : 0 }
    else if (rule.op === '>=') { percent = num >= target ? 100 : 0 }
    else if (rule.op === '<') { percent = num < target ? 100 : 0 }
    else if (rule.op === '<=') { percent = num <= target ? 100 : 0 }
    else if (rule.op === '=') { percent = num === target ? 100 : 0 }
    else if (rule.op === 'contains') { percent = String(shown).toLowerCase().includes(String(rule.value).toLowerCase()) ? 100 : 0 }
    const fillWidth = `${Math.max(0, Math.min(100, percent))}%`
    return {
      backgroundImage: `linear-gradient(to right, ${cfColor} ${fillWidth}, transparent ${fillWidth})`,
      backgroundSize: 'auto auto',
      backgroundRepeat: 'no-repeat',
    }
  }

  function applyColorScaleStyle(
    tab: SheetTab,
    r: number,
    c: number,
    rule: ConditionalRule,
    style: SheetStyle,
  ): React.CSSProperties {
    const value = computed[coordsToRef(r, c)]
    const shown = cellDisplay(r, c)
    const num = typeof value === 'number' ? value : parseFloat(String(shown).replace(/[₦,%\s]/g, ''))
    const target = parseFloat(rule.value.replace(/[₦,%\s]/g, ''))
    // Simple 2-color gradient: below target = original bg, above target = cfColor
    const isMatching = rule.op === '>=' ? num >= target : num <= target
    return {
      background: isMatching ? cfColor : style.bg ?? undefined,
    }
  }

  function removeRule(id: string) {
    mutateTab({ rules: (tab.rules ?? []).filter((r) => r.id !== id) })
  }

  function ruleMatches(rule: ConditionalRule, r: number, c: number): boolean {
    if (r < rule.r1 || r > rule.r2 || c < rule.c1 || c > rule.c2) return false
    const value = computed[coordsToRef(r, c)]
    const shown = cellDisplay(r, c)
    const num = typeof value === 'number' ? value : parseFloat(String(shown).replace(/[₦,%\s]/g, ''))
    const target = parseFloat(rule.value.replace(/[₦,%\s]/g, ''))
    switch (rule.op) {
      case '>': return !isNaN(num) && !isNaN(target) && num > target
      case '<': return !isNaN(num) && !isNaN(target) && num < target
      case '>=': return !isNaN(num) && !isNaN(target) && num >= target
      case '<=': return !isNaN(num) && !isNaN(target) && num <= target
      case '=': return shown.trim().toLowerCase() === rule.value.trim().toLowerCase() || num === target
      case 'contains': return shown.toLowerCase().includes(rule.value.toLowerCase())
    }
  }

  // ------------------------------------------------------------------ filter
  function applyFilter() {
    const hidden: number[] = []
    for (let r = 0; r < tab.rowCount; r++) {
      if (r === 0) continue // keep the header row visible
      const shown = cellDisplay(r, anchor.c).toLowerCase()
      if (filterValue.trim() === '' || !shown.includes(filterValue.trim().toLowerCase())) hidden.push(r)
    }
    mutateTab({ hiddenRows: hidden })
    setFilterOpen(false)
    toast(`Filter applied to column ${indexToCol(anchor.c)}`)
  }

  function clearFilter() {
    mutateTab({ hiddenRows: [] })
    toast('Filter cleared')
  }

  // ------------------------------------------------------------------ sort
  function sortColumn() {
    const lastRow = Math.max(0, ...Object.keys(tab.cells).map((ref) => parseRef(ref)?.r ?? 0))
    if (lastRow < 2) { toast('Add at least two data rows to sort'); return }
    const startRow = rect.r2 > rect.r1 ? rect.r1 : 1
    const endRow = rect.r2 > rect.r1 ? rect.r2 : lastRow
    const col = anchor.c
    const order = Array.from({ length: endRow - startRow + 1 }, (_, i) => startRow + i)
    const valueOf = (r: number) => {
      const v = computed[coordsToRef(r, col)]
      return typeof v === 'number' ? v : cellDisplay(r, col).toLowerCase()
    }
    order.sort((a, b) => {
      const va = valueOf(a); const vb = valueOf(b)
      if (typeof va === 'number' && typeof vb === 'number') return va - vb
      return String(va).localeCompare(String(vb))
    })
    const nextCells = { ...tab.cells }
    const nextStyles = { ...tab.styles }
    const snapshot = order.map((r) => {
      const cells: Record<number, string> = {}
      const styles: Record<number, SheetStyle | undefined> = {}
      for (let c = 0; c < tab.colCount; c++) {
        const ref = coordsToRef(r, c)
        cells[c] = tab.cells[ref] ?? ''
        styles[c] = tab.styles[ref]
      }
      return { cells, styles }
    })
    order.forEach((targetRow, idx) => {
      const source = snapshot[idx]
      for (let c = 0; c < tab.colCount; c++) {
        const ref = coordsToRef(targetRow, c)
        if (source.cells[c]) nextCells[ref] = source.cells[c]
        else delete nextCells[ref]
        if (source.styles[c]) nextStyles[ref] = source.styles[c]!
        else delete nextStyles[ref]
      }
    })
    mutateTab({ cells: nextCells, styles: nextStyles })
    toast(`Sorted column ${indexToCol(col)} ascending`)
  }

  // ------------------------------------------------------------------ import/export
  function currentCsv(): string {
    const lastRow = Math.max(0, ...Object.keys(tab.cells).map((ref) => parseRef(ref)?.r ?? 0))
    const lastCol = Math.max(0, ...Object.keys(tab.cells).map((ref) => parseRef(ref)?.c ?? 0))
    const rows: string[][] = []
    for (let r = 0; r <= lastRow; r++) {
      const row: string[] = []
      for (let c = 0; c <= lastCol; c++) row.push(cellDisplay(r, c))
      rows.push(row)
    }
    return toCSV(rows)
  }

  function exportCSV() {
    download(`${file.name}.csv`, currentCsv(), 'text/csv')
    toast('Exported CSV')
  }

  async function exportXlsx() {
    setExportOpen(false)
    if (!engine) { toast('XLSX export needs the Agora Office Engine service on port 8100'); return }
    try {
      toast('Building XLSX…')
      const blob = await engineService.exportWorkbook(data, file.name)
      engineService.download(`${file.name}.xlsx`, blob)
      toast('XLSX exported (formulas, styles and merges preserved)')
    } catch (error) {
      toast(error instanceof Error ? error.message : 'XLSX export failed')
    }
  }

  async function exportOds() {
    setExportOpen(false)
    if (!engine?.engine.available) { toast('ODS export needs the OpenOffice engine'); return }
    try {
      toast('Converting to ODS…')
      const blob = await engineService.exportSheetAsOds(currentCsv(), file.name)
      engineService.download(`${file.name}.ods`, blob)
      toast('ODS exported (values only through CSV conversion)')
    } catch (error) {
      toast(error instanceof Error ? error.message : 'ODS export failed')
    }
  }

  function importRowsIntoCurrentTab(rows: string[][], sourceLabel: string) {
    if (!rows.length) { toast(`That ${sourceLabel} is empty`); return }
    const header = rows[0].map((h) => h.trim().toLowerCase())
    const matricIdx = header.findIndex((h) => h.includes('matric'))
    const presentIdx = header.findIndex((h) => h.includes('present') || h.includes('attended'))
    const classesIdx = header.findIndex((h) => h.includes('class') || h.includes('total'))
    const nameIdx = header.findIndex((h) => h.includes('name') || h.includes('student'))
    if (matricIdx >= 0 && presentIdx >= 0 && classesIdx >= 0) {
      buildAttendanceSheet(rows, { matricIdx, nameIdx, presentIdx, classesIdx })
      toast('Attendance imported — percentages calculated')
      return
    }
    const cells: Record<string, string> = {}
    rows.forEach((row, r) => row.forEach((value, c) => {
      if (value !== '') cells[coordsToRef(r, c)] = value
    }))
    mutateTab({
      cells,
      styles: {},
      rowCount: Math.max(tab.rowCount, rows.length + 5),
      colCount: Math.max(tab.colCount, rows[0].length),
    })
    toast(`Imported ${rows.length} rows from ${sourceLabel}`)
  }

  async function importCSV(files: FileList | null) {
    const f = files?.[0]
    if (!f) return
    const lower = f.name.toLowerCase()
    try {
      if (lower.endsWith('.xlsx')) {
        if (!engine) { toast('XLSX import needs the Agora Office Engine service'); return }
        const workbook = await engineService.importWorkbook(f)
        onChange({ ...data, sheets: workbook.sheets, activeSheet: workbook.activeSheet ?? 0 })
        setActive(workbook.activeSheet ?? 0)
        toast(`Imported ${workbook.sheets.length} sheet${workbook.sheets.length === 1 ? '' : 's'} from XLSX`)
        return
      }
      if (lower.endsWith('.ods')) {
        if (!engine?.engine.available) { toast('ODS import needs the OpenOffice engine'); return }
        const text = await engineService.importSpreadsheetCsv(f)
        importRowsIntoCurrentTab(parseCSV(text), 'ODS values')
        return
      }
      importRowsIntoCurrentTab(parseCSV(await f.text()), 'CSV')
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Could not import that file')
    }
  }

  function buildAttendanceSheet(
    rows: string[][],
    idx: { matricIdx: number; nameIdx: number; presentIdx: number; classesIdx: number },
  ) {
    const cells: Record<string, string> = {
      A1: 'CSC 301 — Attendance',
      A2: 'Matric', B2: 'Student', C2: 'Classes', D2: 'Present', E2: 'Attendance %', F2: 'Status',
    }
    const styles: Record<string, SheetStyle> = {
      A1: { bold: true },
      A2: { bold: true }, B2: { bold: true }, C2: { bold: true },
      D2: { bold: true }, E2: { bold: true }, F2: { bold: true },
    }
    const dataRows = rows.slice(1).filter((r) => r[idx.matricIdx]?.trim())
    dataRows.forEach((row, i) => {
      const r = i + 3
      cells[`A${r}`] = row[idx.matricIdx] ?? ''
      cells[`B${r}`] = idx.nameIdx >= 0 ? (row[idx.nameIdx] ?? '') : ''
      cells[`C${r}`] = row[idx.classesIdx] ?? ''
      cells[`D${r}`] = row[idx.presentIdx] ?? ''
      cells[`E${r}`] = `=D${r}/C${r}`
      cells[`F${r}`] = `=IF(E${r}<0.75,"${RISK}","OK")`
      styles[`E${r}`] = { format: 'percent', align: 'center' }
      styles[`F${r}`] = { align: 'center', bold: true }
    })
    const last = dataRows.length + 2
    cells[`A${last + 2}`] = 'Threshold 75% — imported from Agora attendance'
    styles[`A${last + 2}`] = { italic: true }
    cells[`A${last + 4}`] = 'Average attendance'
    cells[`B${last + 4}`] = `=AVERAGE(E3:E${last})`
    styles[`B${last + 4}`] = { format: 'percent', align: 'center' }
    mutateTab({
      name: tab.name === 'Sheet 1' ? 'Attendance' : tab.name,
      cells,
      styles,
      rowCount: Math.max(tab.rowCount, last + 8),
      colCount: Math.max(tab.colCount, 6),
      rules: [{
        id: uid(), r1: 2, c1: 5, r2: last, c2: 5,
        op: 'contains', value: RISK, bg: '#f8d7d3', color: '#8b1e1e',
      }],
    })
  }

  // ------------------------------------------------------------------ tabs
  function switchTab(index: number) {
    setActive(index)
    setEditing(false)
    onChange({ ...data, sheets: tabs, activeSheet: index })
  }

  function addTab() {
    const name = `Sheet ${tabs.length + 1}`
    const next = [...tabs, {
      id: uid(), name,
      cells: {}, styles: {},
      colWidths: defaultColWidths(DEFAULT_COLS), rowCount: 60, colCount: DEFAULT_COLS,
    }]
    setActive(next.length - 1)
    onChange({ ...data, sheets: next, activeSheet: next.length - 1 })
    toast(`${name} added`)
  }

  function renameTab() {
    const name = window.prompt('Rename sheet', tab.name)
    if (!name?.trim()) return
    mutateTab({ name: name.trim() })
  }

  function deleteTab() {
    if (tabs.length <= 1) { toast('A workbook needs at least one sheet'); return }
    if (!window.confirm(`Delete “${tab.name}”?`)) return
    const next = tabs.filter((_, i) => i !== activeIndex)
    const index = Math.min(activeIndex, next.length - 1)
    setActive(index)
    undoStack.current.push(clone(tabs))
    onChange({ ...data, sheets: next, activeSheet: index })
    toast('Sheet deleted')
  }

  // ------------------------------------------------------------------ chart
  function openChart() {
    if (showChart) { setShowChart(false); return }
    const selection: Rect = rectSize > 1 ? rect : {
      r1: 1, c1: anchor.c, r2: Math.max(1, ...Object.keys(tab.cells).map((ref) => parseRef(ref)?.r ?? 0)), c2: anchor.c,
    }
    setChartRange(selection)
    setShowChart(true)
    toast(`Charting ${coordsToRef(selection.r1, selection.c1)}:${coordsToRef(selection.r2, selection.c2)}`)
  }

  const chartData = useMemo(() => {
    if (!chartRange) return []
    const out: { label: string; value: number }[] = []
    for (let r = chartRange.r1; r <= chartRange.r2; r++) {
      let total = 0
      let has = false
      for (let c = chartRange.c1; c <= chartRange.c2; c++) {
        const v = computed[coordsToRef(r, c)]
        const n = typeof v === 'number' ? v : parseFloat(String(v).replace(/[₦,%\s]/g, ''))
        if (!isNaN(n)) { total += n; has = true }
      }
      if (has) {
        const label = cellDisplay(r, 0) || cellDisplay(r, chartRange.c1) || `Row ${r + 1}`
        out.push({ label, value: total })
      }
    }
    return out
  }, [chartRange, computed])
  const chartMax = Math.max(1, ...chartData.map((d) => d.value))
  const chartMin = Math.min(0, ...chartData.map((d) => d.value))
  const chartSpan = Math.max(1, chartMax - chartMin)

  const chartPoints = chartData.map((d, i) => {
    const x = chartData.length <= 1 ? 50 : (i / (chartData.length - 1)) * 100
    const y = 92 - ((d.value - chartMin) / chartSpan) * 82
    return `${x},${y}`
  }).join(' ')

  // ------------------------------------------------------------------ render
  const mergeAt = (r: number, c: number) => (tab.merges ?? []).find((m) => m.r1 === r && m.c1 === c)
  const mergeCovers = (r: number, c: number) => (tab.merges ?? []).some((m) =>
    r >= m.r1 && r <= m.r2 && c >= m.c1 && c <= m.c2 && !(r === m.r1 && c === m.c1))

  const activeFilterColumn = tab.hiddenRows && tab.hiddenRows.length > 0 ? anchor.c : null

  return (
    <div className="editor">
      <div className="editor-topbar">
        <button className="btn icon ghost" onClick={onBack} aria-label="Back to files"><Icon name="back" size={17} /></button>
        <span className="brand-mark" style={{ width: 26, height: 26, fontSize: 15 }}>A</span>
        <input
          className="doc-title-input"
          value={titleDraft}
          onChange={(e) => setTitleDraft(e.target.value)}
          onBlur={() => { if (titleDraft.trim() && titleDraft !== file.name) onRename(titleDraft.trim()) }}
          onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }}
          aria-label="Spreadsheet title"
        />
        <span className={`save-pill ${saveState}`}>
          <span className="dot" />
          {saveState === 'saving' ? 'Saving…' : saveState === 'dirty' ? 'Unsaved changes' : 'Saved'}
        </span>
        <div style={{ flex: 1 }} />
        <div className="topbar-actions">
        <button className="btn icon ghost" onClick={undo} aria-label="Undo" title="Undo (Ctrl+Z)"><Icon name="undo" size={16} /></button>
        <button className="btn icon ghost" onClick={redo} aria-label="Redo" title="Redo (Ctrl+Y)"><Icon name="redo" size={16} /></button>
        <div className="menu-wrap">
          <button className="btn ghost" onClick={() => setExportOpen((v) => !v)}>
            <Icon name="download" size={15} /> Export
          </button>
          {exportOpen && (
            <div className="menu" onMouseLeave={() => setExportOpen(false)}>
              <button onClick={() => { exportCSV(); setExportOpen(false) }}><Icon name="download" size={14} /> CSV</button>
              {engine && <button onClick={() => void exportXlsx()}><Icon name="sheet" size={14} /> XLSX · native</button>}
              {engine?.engine.available && engine.capabilities.convert.includes('ods') && (
                <button onClick={() => void exportOds()}><Icon name="sheet" size={14} /> ODS · {engine.engine.name}</button>
              )}
            </div>
          )}
        </div>
        <button className="btn outline" onClick={() => fileInput.current?.click()}><Icon name="upload" size={15} /> Import</button>
        <input ref={fileInput} type="file" accept=".csv,.xlsx,.ods,text/csv" style={{ display: 'none' }} onChange={(e) => { void importCSV(e.target.files); e.target.value = '' }} />
        <button className="btn primary" onClick={() => toast('Spreadsheet saved')}><Icon name="save" size={15} /> Save</button>
        </div>
        <button
          className="btn icon ghost mobile-more-btn"
          onClick={() => setMobileMenuOpen(true)}
          aria-label="More actions"
          aria-expanded={mobileMenuOpen}
        >
          <Icon name="more" size={18} />
        </button>
      </div>

      {mobileMenuOpen && (
        <>
          <div className="mobile-menu-scrim" onClick={() => setMobileMenuOpen(false)} />
          <div className="mobile-menu" role="menu" aria-label="Spreadsheet actions">
            <button role="menuitem" onClick={() => { setMobileMenuOpen(false); undo() }}><Icon name="undo" size={16} /> Undo</button>
            <button role="menuitem" onClick={() => { setMobileMenuOpen(false); redo() }}><Icon name="redo" size={16} /> Redo</button>
            <button role="menuitem" onClick={() => { setMobileMenuOpen(false); exportCSV() }}><Icon name="download" size={16} /> Export CSV</button>
            {engine && <button role="menuitem" onClick={() => { setMobileMenuOpen(false); void exportXlsx() }}><Icon name="sheet" size={16} /> Export XLSX</button>}
            {engine?.engine.available && engine.capabilities.convert.includes('ods') && (
              <button role="menuitem" onClick={() => { setMobileMenuOpen(false); void exportOds() }}><Icon name="sheet" size={16} /> Export ODS</button>
            )}
            <div className="sep" />
            <button role="menuitem" onClick={() => { setMobileMenuOpen(false); fileInput.current?.click() }}><Icon name="upload" size={16} /> Import file</button>
            <button role="menuitem" onClick={() => { setMobileMenuOpen(false); toast('Spreadsheet saved') }}><Icon name="save" size={16} /> Save spreadsheet</button>
          </div>
        </>
      )}

      <div className="toolbar">
        <div className="toolgroup">
          <button className={`tool ${tab.styles[anchorRef]?.bold ? 'on' : ''}`} onClick={() => styleRange({ bold: !tab.styles[anchorRef]?.bold })} aria-label="Bold" title="Bold"><Icon name="bold" size={15} /></button>
          <button className={`tool ${tab.styles[anchorRef]?.italic ? 'on' : ''}`} onClick={() => styleRange({ italic: !tab.styles[anchorRef]?.italic })} aria-label="Italic" title="Italic"><Icon name="italic" size={15} /></button>
          <span style={{ width: 1, height: 18, background: 'var(--line)', margin: '0 3px' }} />
          <label className="color-tool" title="Fill colour">
            <Icon name="palette" size={14} />
            <input type="color" value={tab.styles[anchorRef]?.bg ?? '#ffffff'} onChange={(e) => styleRange({ bg: e.target.value })} aria-label="Fill colour" />
          </label>
          <label className="color-tool" title="Text colour">
            <span style={{ fontWeight: 700, fontSize: 13 }}>A</span>
            <input type="color" value={tab.styles[anchorRef]?.color ?? '#1e1b16'} onChange={(e) => styleRange({ color: e.target.value })} aria-label="Text colour" />
          </label>
        </div>

        <div className="toolgroup">
          <button className={`tool ${tab.styles[anchorRef]?.align === 'left' ? 'on' : ''}`} onClick={() => styleRange({ align: 'left' })} aria-label="Align left"><Icon name="alignLeft" size={15} /></button>
          <button className={`tool ${tab.styles[anchorRef]?.align === 'center' ? 'on' : ''}`} onClick={() => styleRange({ align: 'center' })} aria-label="Align centre"><Icon name="alignCenter" size={15} /></button>
          <button className={`tool ${tab.styles[anchorRef]?.align === 'right' ? 'on' : ''}`} onClick={() => styleRange({ align: 'right' })} aria-label="Align right"><Icon name="alignRight" size={15} /></button>
          <select className="select" value={tab.styles[anchorRef]?.format ?? 'general'} onChange={(e) => styleRange({ format: e.target.value as SheetStyle['format'] })} aria-label="Number format">
            <option value="general">General</option>
            <option value="number">Number</option>
            <option value="currency">Currency ₦</option>
            <option value="percent">Percent</option>
          </select>
        </div>

        <div className="toolgroup">
          <button className="tool" onClick={mergeCells} title="Merge selected cells"><Icon name="merge" size={15} /> Merge</button>
          <button className="tool" onClick={unmergeCells} title="Unmerge cells">Unmerge</button>
          <button className="tool" onClick={() => setCfOpen(true)} title="Conditional formatting"><Icon name="highlight" size={15} /> Rules</button>
          <button className={`tool ${activeFilterColumn !== null ? 'on' : ''}`} onClick={() => setFilterOpen(true)} title="Filter rows"><Icon name="sort" size={15} /> Filter</button>
        </div>

        <div className="toolgroup">
          <button className="tool" onClick={() => insertRow(0)} title="Insert row above"><Icon name="rowAdd" size={15} /></button>
          <button className="tool" onClick={() => insertRow(1)} title="Insert row below"><span style={{ fontSize: 11 }}>Row+</span></button>
          <button className="tool" onClick={deleteRowAt} title="Delete row"><Icon name="trash" size={14} /></button>
          <button className="tool" onClick={() => insertCol(0)} title="Insert column left"><Icon name="colAdd" size={15} /></button>
          <button className="tool" onClick={deleteColAt} title="Delete column">Col−</button>
        </div>

        <div className="toolgroup">
          <input
            className="select"
            style={{ width: 58, textAlign: 'center' }}
            type="number"
            min={50}
            max={400}
            value={colWidth}
            onChange={(e) => setColWidth(Number(e.target.value))}
            aria-label="Column width in pixels"
            title="Column width"
          />
          <button className="tool" onClick={applyWidth} title="Apply column width">Width</button>
          <button className="tool" onClick={sortColumn} title="Sort by active column"><Icon name="sort" size={15} /> Sort</button>
          <button className={`tool ${showChart ? 'on' : ''}`} onClick={openChart} title="Chart"><Icon name="chart" size={15} /> Chart</button>
        </div>

        <div className="toolgroup" style={{ marginLeft: 'auto', borderRight: 0 }}>
          <button className="tool" onClick={clearRange} title="Clear selected cells"><Icon name="trash" size={14} /> Clear</button>
          <span style={{ fontSize: 11, color: 'var(--muted)' }}>{rangeLabel}</span>
        </div>
      </div>

      <div className="formula-bar">
        <span className="cell-address">{rangeLabel}</span>
        <span style={{ color: 'var(--muted)', fontSize: 12, fontStyle: 'italic' }}>fx</span>
        <input
          className="formula-input"
          value={editing ? draft : rawAnchor}
          onChange={(e) => {
            if (!editing) setEditing(true)
            setDraft(e.target.value)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') { e.preventDefault(); commitEditing('down') }
            if (e.key === 'Escape') { setEditing(false); setDraft('') }
          }}
          placeholder="Enter a value or formula, e.g. =SUM(A2:A10)"
          aria-label="Formula bar"
        />
        <span style={{ fontSize: 11.5, color: 'var(--muted)' }}>
          {editing ? 'Editing…' : 'Type = for formulas'}
        </span>
      </div>

      {activeFilterColumn !== null && (
        <div className="sheet-filter-bar">
          <Icon name="sort" size={13} />
          <span>Filter active · column {indexToCol(activeFilterColumn)} · {tab.hiddenRows?.length ?? 0} rows hidden</span>
          <button className="btn sm ghost" onClick={clearFilter}>Clear filter</button>
        </div>
      )}

      {showChart && (
        <div className="chart-panel">
          <h4>
            <Icon name="chart" size={15} /> Chart
            <select className="select" value={chartType} onChange={(e) => setChartType(e.target.value as 'bar' | 'line')} aria-label="Chart type">
              <option value="bar">Bar chart</option>
              <option value="line">Line chart</option>
            </select>
            <span style={{ fontWeight: 400, color: 'var(--muted)' }}>
              {chartRange ? `${coordsToRef(chartRange.r1, chartRange.c1)}:${coordsToRef(chartRange.r2, chartRange.c2)}` : ''}
            </span>
            <button className="btn sm ghost" style={{ marginLeft: 'auto' }} onClick={() => setShowChart(false)}>Hide</button>
          </h4>
          {chartData.length === 0 ? (
            <p style={{ fontSize: 12, color: 'var(--muted)', margin: 0 }}>No numeric values in that range.</p>
          ) : chartType === 'line' ? (
            <div className="chart-line">
              <svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label="Line chart">
                <line x1="0" y1="92" x2="100" y2="92" stroke="var(--line-strong)" strokeWidth="0.4" />
                <polyline points={chartPoints} fill="none" stroke="var(--accent)" strokeWidth="1.4" vectorEffect="non-scaling-stroke" />
                {chartData.map((d, i) => {
                  const x = chartData.length <= 1 ? 50 : (i / (chartData.length - 1)) * 100
                  const y = 92 - ((d.value - chartMin) / chartSpan) * 82
                  return <circle key={i} cx={x} cy={y} r="1.4" fill="var(--accent)" />
                })}
              </svg>
              <div className="chart-labels">
                {chartData.map((d, i) => <span key={i}>{d.label}</span>)}
              </div>
            </div>
          ) : (
            <div className="chart-bars">
              {chartData.map((d, i) => (
                <div className="chart-bar-wrap" key={i}>
                  <span style={{ fontSize: 10, color: 'var(--muted)' }}>{formatValue(d.value)}</span>
                  <div className="chart-bar" style={{ height: `${Math.max(4, (d.value / chartMax) * 100)}px` }} />
                  <span className="chart-label" title={d.label}>{d.label}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="sheet-scroll">
        <div
          className="sheet-table-wrap"
          ref={wrapRef}
          tabIndex={0}
          onKeyDown={onKeyDown}
          onPaste={handlePasteEvent}
          style={{ outline: 'none' }}
        >
          <table className="sheet-grid">
            <thead>
              <tr>
                <th className="corner" style={{ width: 38 }} />
                {Array.from({ length: tab.colCount }, (_, c) => (
                  <th key={c} style={{ width: tab.colWidths[c] ?? 120, minWidth: 64 }}>{indexToCol(c)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: tab.rowCount }, (_, r) => {
                if (tab.hiddenRows?.includes(r)) return null
                return (
                  <tr key={r}>
                    <td className="rowhead">{r + 1}</td>
                    {Array.from({ length: tab.colCount }, (_, c) => {
                      if (mergeCovers(r, c)) return null
                      const merge = mergeAt(r, c)
                      const ref = coordsToRef(r, c)
                      const style = tab.styles[ref] ?? {}
                      const isActive = anchor.r === r && anchor.c === c
                      const inRange = r >= rect.r1 && r <= rect.r2 && c >= rect.c1 && c <= rect.c2
                      const display = cellDisplay(r, c)
                      const isError = typeof display === 'string' && display.startsWith('#') && display.endsWith('!')
                      const isRisk = display === RISK
                      const isNum = computed[ref] !== undefined && typeof computed[ref] === 'number'
                      const align = style.align ?? (isNum ? 'right' : 'left')
                      const rule = (tab.rules ?? []).find((x) => ruleMatches(x, r, c))
                      return (
                        <td
                          key={c}
                          rowSpan={merge ? merge.r2 - merge.r1 + 1 : undefined}
                          colSpan={merge ? merge.c2 - merge.c1 + 1 : undefined}
                          className={[
                            isActive ? 'sel' : '',
                            inRange && !isActive ? 'in-range' : '',
                            isNum ? 'num' : '',
                            isError ? 'err' : '',
                            isRisk ? 'risk' : '',
                          ].join(' ')}
                          style={{
                            width: tab.colWidths[c] ?? 120,
                            minWidth: 64,
                            fontWeight: style.bold ? 600 : 400,
                            fontStyle: style.italic ? 'italic' : 'normal',
                            textAlign: align as React.CSSProperties['textAlign'],
                            color: rule?.color ?? style.color,
                            // Conditional formatting types per assessment "OOXML filter expectations"
                            background: cfRuleType === 'dataBar'
                              ? applyDataBarStyle(tab, r, c, rule, style)
                              : cfRuleType === 'colorScale'
                                ? applyColorScaleStyle(tab, r, c, rule, style)
                                : (rule?.bg ?? style.bg ?? undefined),
                          }}
                          onClick={(e) => {
                            if (e.shiftKey) { setFocus({ r, c }); setEditing(false); return }
                            setAnchor({ r, c })
                            setFocus({ r, c })
                            setEditing(false)
                            wrapRef.current?.focus()
                          }}
                          onDoubleClick={() => {
                            setAnchor({ r, c }); setFocus({ r, c })
                            setDraft(cellRaw(r, c)); setEditing(true)
                          }}
                          title={isActive && rawAnchor ? rawAnchor : undefined}
                        >
                          {isActive && editing ? (
                            <input
                              autoFocus
                              value={draft}
                              onChange={(e) => setDraft(e.target.value)}
                              onBlur={() => commitEditing('none')}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') { e.preventDefault(); commitEditing('down') }
                                else if (e.key === 'Tab') { e.preventDefault(); commitEditing('right') }
                                else if (e.key === 'Escape') { setEditing(false) }
                              }}
                              style={{ textAlign: align as React.CSSProperties['textAlign'] }}
                              aria-label={`Cell ${ref}`}
                            />
                          ) : (
                            display
                          )}
                        </td>
                      )
                    })}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="sheet-tabs">
        <div className="sheet-tab-list">
          {tabs.map((t, i) => (
            <button
              key={t.id}
              className={`sheet-tab ${i === activeIndex ? 'on' : ''}`}
              onClick={() => switchTab(i)}
              onDoubleClick={() => { switchTab(i); setTimeout(renameTab, 0) }}
              title="Double-click to rename"
            >
              {t.name}
            </button>
          ))}
          <button className="sheet-tab add" onClick={addTab} aria-label="Add sheet" title="Add sheet">＋</button>
        </div>
        <div className="sheet-tab-actions">
          <span>{tab.cells ? Object.keys(tab.cells).length : 0} cells</span>
          <button className="btn sm ghost" onClick={renameTab}><Icon name="pencil" size={13} /></button>
          <button className="btn sm ghost" onClick={deleteTab} aria-label="Delete sheet"><Icon name="trash" size={13} /></button>
          <span className="tab-pill">Sheet {activeIndex + 1} of {tabs.length}</span>
        </div>
      </div>

      {/* conditional formatting */}
      {cfOpen && (
        <div className="modal-backdrop" onClick={() => setCfOpen(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3>Conditional formatting</h3>
            <p>Highlight cells in <strong>{rangeLabel}</strong> that match a rule.</p>
            <div className="form-grid two">
              <label className="form-row">
                <span>Condition</span>
                <select className="select" value={cfOp} onChange={(e) => setCfOp(e.target.value as ConditionalOp)}>
                  <option value=">">Greater than</option>
                  <option value="<">Less than</option>
                  <option value=">=">At least</option>
                  <option value="<=">At most</option>
                  <option value="=">Equals</option>
                  <option value="contains">Contains</option>
                </select>
              </label>
              <label className="form-row">
                <span>Value</span>
                <input className="field" value={cfValue} onChange={(e) => setCfValue(e.target.value)} placeholder="e.g. 75" />
              </label>
            </div>
            <label className="form-row">
              <span>Rule type</span>
              <select className="select" value={cfRuleType} onChange={(e) => setCfRuleType(e.target.value as 'solid' | 'colorScale' | 'dataBar')}>
                <option value="solid">Solid fill color</option>
                <option value="colorScale">Color scale (2-color gradient)</option>
                <option value="dataBar">Data bar (progress bar)</option>
              </select>
            </label>
            <label className="form-row" style={{ marginTop: 10, justifyContent: 'flex-start' }}>
              <span>Fill colour</span>
              <input type="color" value={cfColor} onChange={(e) => setCfColor(e.target.value)} style={{ width: 34, height: 26, padding: 1, border: '1px solid var(--line-strong)', borderRadius: 5 }} />
            </label>
            {(tab.rules ?? []).length > 0 && (
              <div className="rule-list">
                <div className="form-label">Active rules</div>
                {(tab.rules ?? []).map((r) => (
                  <div className="rule-item" key={r.id}>
                    <span className="rule-swatch" style={{ background: r.bg }} />
                    <span>{coordsToRef(r.r1, r.c1)}:{coordsToRef(r.r2, r.c2)} · {r.op} {r.value}</span>
                    <button className="btn sm ghost" onClick={() => removeRule(r.id)} aria-label="Remove rule"><Icon name="x" size={12} /></button>
                  </div>
                ))}
              </div>
            )}
            <div className="modal-actions">
              <button className="btn outline" onClick={() => setCfOpen(false)}>Close</button>
              <button className="btn primary" onClick={addRule}>Add rule</button>
            </div>
          </div>
        </div>
      )}

      {/* filter */}
      {filterOpen && (
        <div className="modal-backdrop" onClick={() => setFilterOpen(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3>Filter rows</h3>
            <p>Show rows where column <strong>{indexToCol(anchor.c)}</strong> contains the text below.</p>
            <input className="field" autoFocus value={filterValue} onChange={(e) => setFilterValue(e.target.value)} placeholder="e.g. CSC/2023 or AT RISK" />
            <div className="modal-actions">
              <button className="btn outline" onClick={clearFilter}>Clear</button>
              <button className="btn primary" onClick={applyFilter}>Apply filter</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
