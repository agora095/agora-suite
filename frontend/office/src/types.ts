export type FileKind = 'doc' | 'sheet' | 'slides'

export type Theme = 'paper' | 'ink' | 'bordeaux' | 'midnight' | 'gold'

export interface DocSettings {
  margins: 'narrow' | 'normal' | 'wide'
  orientation: 'portrait' | 'landscape'
  paper: 'a4' | 'letter'
  header: string
  footer: string
  showPageNumbers: boolean
  theme?: 'academic' | 'modern' | 'classic' | 'compact'
  pageColor?: string
  pageBorder?: 'none' | 'thin' | 'double' | 'thick'
  watermark?: string
  columns?: 1 | 2 | 3
  paragraphSpacing?: 'compact' | 'normal' | 'relaxed'
  lineNumbers?: boolean
  hyphenation?: boolean
  readOnly?: boolean
}

export interface DocData {
  /**
   * Canonical TipTap/ProseMirror JSON document. This is the format the Agora
   * backend stores (`OfficeDocuments.content`). Optional so older files that
   * only have `html` still load; the editor converts HTML on open.
   */
  content?: Record<string, unknown>
  /** Derived HTML, kept for print/export and legacy files. */
  html?: string
  settings?: DocSettings
}

export interface SheetStyle {
  bold?: boolean
  italic?: boolean
  underline?: boolean
  align?: 'left' | 'center' | 'right'
  valign?: 'top' | 'middle' | 'bottom'
  wrap?: boolean
  format?: 'general' | 'number' | 'currency' | 'percent'
  color?: string
  bg?: string
  fontFamily?: string
  fontSize?: number
  border?: boolean
}

export interface Merge {
  id: string
  r1: number
  c1: number
  r2: number
  c2: number
}

export type ConditionalOp = '>' | '<' | '>=' | '<=' | '=' | 'contains'

export interface ConditionalRule {
  id: string
  r1: number
  c1: number
  r2: number
  c2: number
  op: ConditionalOp
  value: string
  bg: string
  color?: string
  /** 'solid' = fill color, 'colorScale' = gradient, 'dataBar' = progress bar */
  type?: 'solid' | 'colorScale' | 'dataBar'
}

export interface SheetTab {
  id: string
  name: string
  cells: Record<string, string>
  styles: Record<string, SheetStyle>
  colWidths: number[]
  rowCount: number
  colCount: number
  merges?: Merge[]
  rules?: ConditionalRule[]
  hiddenRows?: number[]
}

export interface SheetData {
  /** Modern workbook shape: one or more tabs. */
  sheets?: SheetTab[]
  activeSheet?: number
  /** Legacy single-sheet fields, kept for older saved files. */
  cells?: Record<string, string>
  styles?: Record<string, SheetStyle>
  colWidths?: number[]
  rowCount?: number
  colCount?: number
}

export type SlideShape = 'rect' | 'roundRect' | 'ellipse' | 'line' | 'triangle' | 'arrow' | 'star'

export interface SlideElement {
  id: string
  type: 'text' | 'shape' | 'image'
  x: number
  y: number
  w: number
  h: number
  text?: string
  shape?: SlideShape
  fill?: string
  color?: string
  src?: string
  fontSize?: number
  bold?: boolean
  italic?: boolean
  fontFamily?: string
  align?: 'left' | 'center' | 'right'
  opacity?: number
  radius?: number
  rotation?: number
  borderColor?: string
  borderWidth?: number
}

export type SlideTransition = 'none' | 'fade' | 'slide' | 'zoom'

export interface Slide {
  id: string
  title: string
  body: string
  layout: 'title' | 'title-content' | 'section' | 'blank'
  bg: string
  color: string
  elements?: SlideElement[]
  notes?: string
  transition?: SlideTransition
  align?: 'left' | 'center'
  titleSize?: number
  bodySize?: number
  fontFamily?: string
  bgImage?: string
}

export interface SlidesData {
  slides: Slide[]
  theme: Theme
}

export interface OfficeFile {
  id: string
  kind: FileKind
  name: string
  createdAt: number
  updatedAt: number
  starred: boolean
  data: DocData | SheetData | SlidesData
}

export type SaveState = 'saved' | 'saving' | 'dirty'
