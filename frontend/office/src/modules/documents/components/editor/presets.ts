import type { DocSettings } from '../../../types'

export type DocTheme = NonNullable<DocSettings['theme']>
export type PageBorder = NonNullable<DocSettings['pageBorder']>
export type ParagraphSpacing = NonNullable<DocSettings['paragraphSpacing']>
export type ViewMode = 'print' | 'web' | 'read'
export type DocumentTab =
  | 'home'
  | 'insert'
  | 'design'
  | 'layout'
  | 'references'
  | 'review'
  | 'view'

export const DEFAULT_SETTINGS: Required<DocSettings> = {
  margins: 'normal',
  orientation: 'portrait',
  paper: 'a4',
  header: '',
  footer: '',
  showPageNumbers: true,
  theme: 'academic',
  pageColor: '#ffffff',
  pageBorder: 'none',
  watermark: '',
  columns: 1,
  paragraphSpacing: 'normal',
  lineNumbers: false,
  hyphenation: false,
  readOnly: false,
}

export const MARGIN_PX: Record<DocSettings['margins'], number> = {
  narrow: 46,
  normal: 78,
  wide: 106,
}

export const MARGIN_PRINT: Record<DocSettings['margins'], string> = {
  narrow: '12mm',
  normal: '20mm',
  wide: '30mm',
}

export const FONT_SIZES = [12, 14, 16, 17, 18, 20, 22, 24, 28, 32, 36, 48, 64]

export const DOC_TABS: { id: DocumentTab; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'insert', label: 'Insert' },
  { id: 'design', label: 'Design' },
  { id: 'layout', label: 'Layout' },
  { id: 'references', label: 'References' },
  { id: 'review', label: 'Review' },
  { id: 'view', label: 'View' },
]

export const STYLE_OPTIONS = [
  { value: 'p', label: 'Body text' },
  { value: 'h1', label: 'Heading 1' },
  { value: 'h2', label: 'Heading 2' },
  { value: 'h3', label: 'Heading 3' },
  { value: 'blockquote', label: 'Quote' },
  { value: 'title', label: 'Title' },
  { value: 'subtitle', label: 'Subtitle' },
  { value: 'caption', label: 'Caption' },
  { value: 'no-spacing', label: 'No spacing' },
]

export const THEME_OPTIONS: { value: DocTheme; label: string }[] = [
  { value: 'academic', label: 'Academic (serif)' },
  { value: 'modern', label: 'Modern (sans)' },
  { value: 'classic', label: 'Classic (book)' },
  { value: 'compact', label: 'Compact (dense)' },
]

export const PARAGRAPH_SPACING_OPTIONS: { value: ParagraphSpacing; label: string }[] = [
  { value: 'compact', label: 'Compact' },
  { value: 'normal', label: 'Normal' },
  { value: 'relaxed', label: 'Relaxed' },
]

export const PAGE_BORDER_OPTIONS: { value: PageBorder; label: string }[] = [
  { value: 'none', label: 'None' },
  { value: 'thin', label: 'Thin line' },
  { value: 'double', label: 'Double line' },
  { value: 'thick', label: 'Thick frame' },
]

export const COLUMN_OPTIONS: { value: string; label: string }[] = [
  { value: '1', label: 'One column' },
  { value: '2', label: 'Two columns' },
  { value: '3', label: 'Three columns' },
]

export const CASE_OPTIONS = [
  { value: 'upper', label: 'UPPERCASE' },
  { value: 'lower', label: 'lowercase' },
  { value: 'title', label: 'Title Case' },
  { value: 'sentence', label: 'Sentence case' },
]

export const SYMBOLS = [
  '©', '®', '™', '§', '¶', '†', '‡', '•', '…', '–', '—',
  '±', '×', '÷', '≠', '≤', '≥', '≈', '∞', '→', '←', '↔', '⇒', '⇐',
  'α', 'β', 'γ', 'δ', 'θ', 'λ', 'μ', 'π', 'σ', 'Ω', '∑', '√', '∂', '∫', '∈', '⊂', '∪', '∩',
  '°', '′', '″', '€', '£', '¥', '₦', '✓', '★', '☆',
]

export const SHAPE_KINDS = [
  { value: 'rectangle', label: 'Rectangle' },
  { value: 'rounded', label: 'Rounded rectangle' },
  { value: 'ellipse', label: 'Oval' },
  { value: 'line', label: 'Line' },
  { value: 'arrow', label: 'Arrow' },
  { value: 'diamond', label: 'Diamond' },
]

export const SHAPE_COLORS = [
  { value: '#8a3b34', label: 'Bordeaux' },
  { value: '#26261f', label: 'Ink' },
  { value: '#a07a2c', label: 'Gold' },
  { value: '#3f5a6b', label: 'Slate blue' },
  { value: '#d9cfbd', label: 'Sand' },
]

export const TEXTBOX_VARIANTS = [
  { value: 'simple', label: 'Simple box' },
  { value: 'callout', label: 'Callout' },
  { value: 'note', label: 'Note' },
]

export const COVER_TEMPLATES = [
  { id: 'classic', label: 'Classic', desc: 'Centered serif title with author and date.' },
  { id: 'report', label: 'Report', desc: 'Left-aligned title, subtitle and delivery details.' },
  { id: 'minimal', label: 'Minimal', desc: 'Large title with a thin rule and date.' },
]
