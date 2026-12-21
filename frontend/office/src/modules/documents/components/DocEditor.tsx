import React, { useEffect, useMemo, useRef, useState } from 'react'
import { EditorContent, useEditor } from '@tiptap/react'
import type { Editor, JSONContent } from '@tiptap/core'
import { Icon } from '../../../components/icons'
import type { DocData, DocSettings, OfficeFile, SaveState } from '../../../types'
import { download } from '../../../lib/storage'
import type { EngineHealth } from '../../../lib/engine'
import { adapterGateway, type EngineAdapter } from '../../../core/gateway'
import { buildDocExtensions } from './editor/config'
import {
  collectComments,
  collectFootnotes,
  collectHeadings,
  collectTocEntries,
  countNodes,
  countParagraphStyle,
  replaceTextInDoc,
} from './editor/doc-json'
import {
  COVER_TEMPLATES,
  DEFAULT_SETTINGS,
  MARGIN_PRINT,
  MARGIN_PX,
  SHAPE_COLORS,
  SHAPE_KINDS,
  SYMBOLS,
  TEXTBOX_VARIANTS,
  type DocumentTab,
  type ViewMode,
} from './editor/presets'
import { DocRibbon, type RibbonActive } from './DocRibbon'

const engineService = adapterGateway.require<EngineAdapter>('engine')

interface Props {
  file: OfficeFile
  saveState: SaveState
  engine: EngineHealth | null
  onChange: (data: DocData) => void
  onBack: () => void
  onRename: (name: string) => void
  toast: (message: string) => void
}

const TEMPLATES = [
  {
    id: 'blank',
    name: 'Blank document',
    desc: 'A clean page with just a title.',
    html: '<h1>Untitled document</h1><p>Start writing here…</p>',
  },
  {
    id: 'notes',
    name: 'Lecture notes',
    desc: 'Objectives, notes and a summary for a class.',
    html: `<h1>Lecture notes</h1>
<p><strong>Course:</strong> CSC 301 · <strong>Week:</strong> 4 · <strong>Lecturer:</strong> Dr. Ada Obi</p>
<h2>Learning objectives</h2>
<ul><li>Explain the core concept in your own words.</li><li>Apply it to a worked example.</li><li>Identify common mistakes.</li></ul>
<h2>Key notes</h2>
<p>Write the main explanation here. Keep paragraphs short so the notes are easy to scan on a phone.</p>
<blockquote>Use this block for a definition or a quote that students should remember.</blockquote>
<h2>Worked example</h2>
<table><tbody><tr><th>Step</th><th>What happens</th></tr><tr><td>1</td><td>Describe the starting point.</td></tr><tr><td>2</td><td>Apply the rule.</td></tr></tbody></table>
<h2>Summary</h2>
<p>Three sentences that recap the lecture.</p>`,
  },
  {
    id: 'assignment',
    name: 'Assignment brief',
    desc: 'Question, requirements, marking and submission.',
    html: `<h1>Assignment</h1>
<p><strong>Course:</strong> CSC 301 · <strong>Due:</strong> Friday, 6 December · <strong>Weight:</strong> 15%</p>
<h2>Question</h2>
<p>State the problem clearly, including any data or scenario the student must use.</p>
<h2>Requirements</h2>
<ol><li>Answer all parts.</li><li>Show your working.</li><li>Submit a single PDF named with your matric number.</li></ol>
<h2>Marking scheme</h2>
<table><tbody><tr><th>Criterion</th><th>Marks</th></tr><tr><td>Correctness</td><td>10</td></tr><tr><td>Clarity of explanation</td><td>5</td></tr></tbody></table>
<h2>Submission</h2>
<p>Upload to the Agora course page before the deadline. Late work loses 10% per day.</p>`,
  },
  {
    id: 'report',
    name: 'Project report',
    desc: 'A standard report structure with headings.',
    html: `<h1>Project report title</h1>
<p><em>Author · Department of Computer Science · 2025/2026</em></p>
<h2>Abstract</h2><p>A short summary of the problem, method and result.</p>
<h2>Introduction</h2><p>Background, motivation and the question this project answers.</p>
<h2>Methodology</h2><p>How the work was done, with enough detail to reproduce it.</p>
<h2>Results</h2><p>What was found. Refer to tables and figures.</p>
<h2>Discussion</h2><p>Interpretation, limitations and threats to validity.</p>
<h2>Conclusion</h2><p>The answer, and what should happen next.</p>
<h2>References</h2><p>List sources in a consistent style.</p>`,
  },
  {
    id: 'minutes',
    name: 'Meeting minutes',
    desc: 'Attendees, agenda and action items.',
    html: `<h1>Meeting minutes</h1>
<p><strong>Date:</strong> 2 December 2026 · <strong>Time:</strong> 10:00 · <strong>Venue:</strong> Department office</p>
<h2>Attendees</h2>
<table><tbody><tr><th>Name</th><th>Role</th></tr><tr><td>&nbsp;</td><td>&nbsp;</td></tr></tbody></table>
<h2>Agenda</h2><ol><li>Item one</li><li>Item two</li></ol>
<h2>Decisions</h2><p>Record what was agreed, not the whole discussion.</p>
<h2>Action items</h2>
<table><tbody><tr><th>Action</th><th>Owner</th><th>Due</th></tr><tr><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td></tr></tbody></table>`,
  },
]

const ZOOM_STEPS = [80, 90, 100, 110, 125]

function normalizeSettings(raw?: DocSettings): Required<DocSettings> {
  return { ...DEFAULT_SETTINGS, ...(raw ?? {}) } as Required<DocSettings>
}

function escapeHtml(s: string) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

function escapeRegExp(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function cleanImportedHtml(html: string): string {
  const parsed = new DOMParser().parseFromString(html, 'text/html')
  parsed.querySelectorAll('script,style,meta,link,base').forEach((node) => node.remove())
  parsed.querySelectorAll('*').forEach((element) => {
    for (const attr of Array.from(element.attributes)) {
      if (/^on/i.test(attr.name)) element.removeAttribute(attr.name)
    }
  })
  return parsed.body.innerHTML || '<p></p>'
}

function formatToday(): string {
  return new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })
}

export function DocEditor({ file, saveState, engine, onChange, onBack, onRename, toast }: Props) {
  const data = file.data as DocData
  const settings = normalizeSettings(data.settings)

  const settingsRef = useRef(settings)
  settingsRef.current = settings
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange

  const pageRef = useRef<HTMLDivElement>(null)
  const imageRef = useRef<HTMLInputElement>(null)
  const importRef = useRef<HTMLInputElement>(null)
  const savedSelectionRef = useRef<{ from: number; to: number } | null>(null)
  const painterMarksRef = useRef<{ type: string; attrs: Record<string, unknown> }[] | null>(null)

  const [revision, setRevision] = useState(0)
  const [titleDraft, setTitleDraft] = useState(file.name)
  const [zoom, setZoom] = useState(100)
  const [importing, setImporting] = useState(false)
  const [exportOpen, setExportOpen] = useState(false)
  const [findOpen, setFindOpen] = useState(false)
  const [findText, setFindText] = useState('')
  const [replaceText, setReplaceText] = useState('')
  const [matchCase, setMatchCase] = useState(false)
  const [setupOpen, setSetupOpen] = useState(false)
  const [setupDraft, setSetupDraft] = useState<Required<DocSettings>>(settings)
  const [templatesOpen, setTemplatesOpen] = useState(false)
  const [tableOpen, setTableOpen] = useState(false)
  const [tableRows, setTableRows] = useState(3)
  const [tableCols, setTableCols] = useState(3)
  const [tableHeader, setTableHeader] = useState(true)
  const [outlineOpen, setOutlineOpen] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  // Word-like ribbon, design, review and view state
  const [tab, setTab] = useState<DocumentTab>('home')
  const [viewMode, setViewMode] = useState<ViewMode>('print')
  const [showRuler, setShowRuler] = useState(false)
  const [showGrid, setShowGrid] = useState(false)
  const [commentsVisible, setCommentsVisible] = useState(true)
  const [commentsOpen, setCommentsOpen] = useState(false)
  const [painterArmed, setPainterArmed] = useState(false)
  const [speaking, setSpeaking] = useState(false)

  const [symbolOpen, setSymbolOpen] = useState(false)
  const [shapeOpen, setShapeOpen] = useState(false)
  const [shapeKind, setShapeKind] = useState('rounded')
  const [shapeColor, setShapeColor] = useState(SHAPE_COLORS[0].value)
  const [shapeLabel, setShapeLabel] = useState('')
  const [textboxOpen, setTextboxOpen] = useState(false)
  const [textboxVariant, setTextboxVariant] = useState('simple')
  const [coverOpen, setCoverOpen] = useState(false)
  const [coverId, setCoverId] = useState('classic')
  const [coverTitle, setCoverTitle] = useState(file.name.replace(/\.[^.]+$/, ''))
  const [coverSubtitle, setCoverSubtitle] = useState('')
  const [commentOpen, setCommentOpen] = useState(false)
  const [commentText, setCommentText] = useState('')
  const [footnoteOpen, setFootnoteOpen] = useState(false)
  const [footnoteText, setFootnoteText] = useState('')
  const [footnoteEditId, setFootnoteEditId] = useState<string | null>(null)
  const [captionOpen, setCaptionOpen] = useState(false)
  const [captionText, setCaptionText] = useState('')
  const [wordCountOpen, setWordCountOpen] = useState(false)
  const [watermarkOpen, setWatermarkOpen] = useState(false)
  const [watermarkDraft, setWatermarkDraft] = useState(settings.watermark)

  const versionRef = useRef(0)

  function persist(ed: Editor | null) {
    if (!ed) return
    onChangeRef.current({
      content: ed.getJSON() as unknown as Record<string, unknown>,
      html: ed.getHTML(),
      settings: settingsRef.current,
    })
  }

  const editor = useEditor({
    extensions: buildDocExtensions(),
    content: (data.content as JSONContent | undefined) ?? data.html ?? '<p></p>',
    editorProps: {
      attributes: { class: 'doc-content', spellcheck: 'true', 'aria-label': 'Document content' },
    },
    onUpdate: ({ editor: ed }) => {
      versionRef.current += 1
      setRevision((r) => r + 1)
      persist(ed)
    },
    onSelectionUpdate: () => {
      versionRef.current += 1
      setRevision((r) => r + 1)
    },
    // Toggling a stored mark (bold/italic with no text selected) does not emit
    // an update or selection change, so reflect every transaction in the UI.
    onTransaction: () => {
      setRevision((r) => r + 1)
    },
  }, [])

  useEffect(() => { setTitleDraft(file.name) }, [file.name])
  useEffect(() => { editor?.setEditable(!settings.readOnly) }, [editor, settings.readOnly])
  useEffect(() => () => { window.speechSynthesis?.cancel?.() }, [])

  const pageWidth = useMemo(() => {
    const base = settings.paper === 'letter' ? 816 : 794
    return settings.orientation === 'landscape' ? Math.round(base * 1.414) : base
  }, [settings.paper, settings.orientation])
  const pageMinHeight = settings.orientation === 'landscape' ? 760 : 1040
  const pad = MARGIN_PX[settings.margins]

  // Print page size follows document settings
  useEffect(() => {
    let style = document.getElementById('agora-print-style') as HTMLStyleElement | null
    if (!style) {
      style = document.createElement('style')
      style.id = 'agora-print-style'
      document.head.appendChild(style)
    }
    style.textContent = `@page { size: ${settings.paper === 'letter' ? 'Letter' : 'A4'} ${settings.orientation}; margin: ${MARGIN_PRINT[settings.margins]}; }`
  }, [settings.paper, settings.orientation, settings.margins])

  const metrics = useMemo(() => {
    if (!editor) {
      return {
        words: 0,
        chars: 0,
        charsNoSpaces: 0,
        paragraphs: 0,
        pages: 1,
        headings: [] as ReturnType<typeof collectHeadings>,
        footnotes: [] as ReturnType<typeof collectFootnotes>,
        comments: [] as ReturnType<typeof collectComments>,
      }
    }
    const text = editor.getText()
    const trimmed = text.trim()
    const json = editor.getJSON()
    return {
      words: trimmed ? trimmed.split(/\s+/).length : 0,
      chars: text.length,
      charsNoSpaces: text.replace(/\s/g, '').length,
      paragraphs: countNodes(json, 'paragraph'),
      pages: 1 + countNodes(json, 'pageBreak'),
      headings: collectHeadings(json),
      footnotes: collectFootnotes(json),
      comments: collectComments(json),
    }
  }, [editor, revision])

  const active = {
    bold: editor?.isActive('bold') ?? false,
    italic: editor?.isActive('italic') ?? false,
    underline: editor?.isActive('underline') ?? false,
    strike: editor?.isActive('strike') ?? false,
    superscript: editor?.isActive('superscript') ?? false,
    subscript: editor?.isActive('subscript') ?? false,
    bulletList: editor?.isActive('bulletList') ?? false,
    orderedList: editor?.isActive('orderedList') ?? false,
    alignLeft: editor?.isActive({ textAlign: 'left' }) ?? false,
    alignCenter: editor?.isActive({ textAlign: 'center' }) ?? false,
    alignRight: editor?.isActive({ textAlign: 'right' }) ?? false,
    justify: editor?.isActive({ textAlign: 'justify' }) ?? false,
    inTable: editor?.isActive('table') ?? false,
  }

  const paragraphStyle = editor?.getAttributes('paragraph').docStyle as string | null | undefined
  const blockValue = editor?.isActive('heading', { level: 1 })
    ? 'h1'
    : editor?.isActive('heading', { level: 2 })
      ? 'h2'
      : editor?.isActive('heading', { level: 3 })
        ? 'h3'
        : editor?.isActive('blockquote')
          ? 'blockquote'
          : paragraphStyle || 'p'

  const fontSizeValue = String(editor?.getAttributes('textStyle').fontSize ?? '')
  const fontFamilyValue = String(editor?.getAttributes('textStyle').fontFamily ?? '')
  const inTable = active.inTable

  const ribbonActive: RibbonActive = {
    ...active,
    painterArmed,
    speaking,
    commentsVisible,
    showRuler,
    showGrid,
    viewMode,
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey
      if (mod && e.key.toLowerCase() === 's') {
        e.preventDefault(); persist(editor); toast('Document saved')
      } else if (mod && e.key.toLowerCase() === 'f') {
        e.preventDefault(); setFindOpen(true)
      } else if (mod && e.key === 'Enter') {
        e.preventDefault(); insertPageBreak()
      } else if (mod && e.key.toLowerCase() === 'k') {
        e.preventDefault(); insertLink()
      } else if (e.key === 'Escape' && viewMode === 'read') {
        e.preventDefault(); setViewMode('print')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  // ---------------------------------------------------------------- actions
  function insertPageBreak() {
    editor?.chain().focus().insertContent({ type: 'pageBreak' }).run()
    toast('Page break inserted')
  }

  function insertLink() {
    const url = window.prompt('Link URL', 'https://')
    if (!url) return
    editor?.chain().focus().extendMarkRange('link').setLink({ href: url }).run()
  }

  function insertImage(files: FileList | null) {
    const f = files?.[0]
    if (!f) return
    if (!f.type.startsWith('image/')) { toast('Please choose an image file'); return }
    if (f.size > 2.5 * 1024 * 1024) { toast('Image is too large (max 2.5 MB for local save)'); return }
    const reader = new FileReader()
    reader.onload = () => { editor?.chain().focus().setImage({ src: String(reader.result) }).run() }
    reader.readAsDataURL(f)
  }

  function insertTable() {
    const rows = Math.max(1, Math.min(30, tableRows))
    const cols = Math.max(1, Math.min(12, tableCols))
    editor?.chain().focus().insertTable({ rows, cols, withHeaderRow: tableHeader }).run()
    setTableOpen(false)
    toast(`Inserted a ${rows}×${cols} table`)
  }

  function insertBlockAtCursor(content: JSONContent) {
    if (!editor) return
    // Collapse first so a block insert never replaces a text selection, and
    // collapse after so the next insert does not replace the new block node.
    const to = editor.state.selection.to
    editor.chain().focus().setTextSelection(to).insertContent(content).run()
    editor.chain().focus().setTextSelection(editor.state.selection.to).run()
  }

  function updateSettings(patch: Partial<DocSettings>) {
    const next = { ...settings, ...patch } as Required<DocSettings>
    settingsRef.current = next
    onChangeRef.current({
      content: editor?.getJSON() as unknown as Record<string, unknown> | undefined,
      html: editor?.getHTML(),
      settings: next,
    })
  }

  function applyParagraphStyle(value: string) {
    if (!editor) return
    if (value === 'p') {
      editor.chain().focus().setParagraph().updateAttributes('paragraph', { docStyle: null }).run()
    } else if (value === 'h1' || value === 'h2' || value === 'h3') {
      editor.chain().focus().setHeading({ level: Number(value[1]) as 1 | 2 | 3 }).run()
    } else if (value === 'blockquote') {
      editor.chain().focus().toggleBlockquote().run()
    } else {
      editor.chain().focus().setParagraph().updateAttributes('paragraph', { docStyle: value }).run()
    }
  }

  function currentFontSize(): number {
    const raw = editor?.getAttributes('textStyle').fontSize as string | undefined
    if (raw) {
      const parsed = parseFloat(raw)
      if (Number.isFinite(parsed)) return parsed
    }
    return 17
  }

  function stepFont(delta: number) {
    const next = Math.min(72, Math.max(8, currentFontSize() + delta))
    editor?.chain().focus().setFontSize(`${next}px`).run()
  }

  function adjustParagraphIndent(delta: number) {
    if (!editor) return
    const nodeType = editor.isActive('heading') ? 'heading' : 'paragraph'
    const current = Number(editor.getAttributes(nodeType).indent ?? 0)
    const next = Math.max(0, Math.min(8, current + delta))
    editor.chain().focus().updateAttributes(nodeType, { indent: next }).run()
  }

  function selectionText(): string {
    if (!editor) return ''
    const { from, to } = editor.state.selection
    if (from === to) return ''
    return editor.state.doc.textBetween(from, to, ' ')
  }

  async function copySelection() {
    const text = selectionText()
    if (!text) { toast('Select text first'); return }
    try {
      await navigator.clipboard.writeText(text)
      toast('Copied')
    } catch {
      toast('Clipboard access is unavailable')
    }
  }

  async function cutSelection() {
    const text = selectionText()
    if (!text) { toast('Select text first'); return }
    try {
      await navigator.clipboard.writeText(text)
      editor?.chain().focus().deleteSelection().run()
      toast('Cut')
    } catch {
      toast('Clipboard access is unavailable')
    }
  }

  async function pasteText() {
    if (!editor) return
    try {
      const text = await navigator.clipboard.readText()
      if (!text) { toast('Clipboard is empty'); return }
      editor.chain().focus().insertContent(text).run()
      toast('Pasted')
    } catch {
      toast('Clipboard access was blocked by the browser')
    }
  }

  function toggleFormatPainter() {
    if (!editor) return
    if (painterMarksRef.current) {
      const chain = editor.chain().focus()
      for (const mark of painterMarksRef.current) {
        chain.setMark(mark.type, mark.attrs)
      }
      chain.run()
      painterMarksRef.current = null
      setPainterArmed(false)
      toast('Formatting applied')
      return
    }
    const { $from } = editor.state.selection
    const marks = ($from.marks() ?? [])
      .filter((mark) => mark.type.name !== 'comment')
      .map((mark) => ({ type: mark.type.name, attrs: { ...(mark.attrs as Record<string, unknown>) } }))
    painterMarksRef.current = marks
    setPainterArmed(true)
    toast('Formatting copied — select text and click Format painter again')
  }

  function changeCase(mode: string) {
    if (!editor) return
    const { from, to } = editor.state.selection
    if (from === to) { toast('Select text to change case'); return }
    const raw = editor.state.doc.textBetween(from, to, ' ')
    const transformed =
      mode === 'upper'
        ? raw.toUpperCase()
        : mode === 'lower'
          ? raw.toLowerCase()
          : mode === 'title'
            ? raw.toLowerCase().replace(/\b([a-z])/g, (m) => m.toUpperCase())
            : raw.toLowerCase().replace(/(^\s*\w|[.!?]\s+\w)/g, (m) => m.toUpperCase())
    editor.chain().focus().insertContentAt({ from, to }, transformed).run()
    toast('Case changed')
  }

  // ---------------------------------------------------------------- TOC / notes / comments
  function insertToc() {
    if (!editor) return
    const items = collectTocEntries(editor.getJSON())
    if (items.length === 0) { toast('Add headings (H1–H3) before inserting a table of contents'); return }
    insertBlockAtCursor({
      type: 'tableOfContents',
      attrs: { title: 'Table of Contents', items, updatedAt: Date.now() },
    })
    toast('Table of contents inserted')
  }

  function updateToc() {
    if (!editor) return
    const items = collectTocEntries(editor.getJSON())
    let pos: number | null = null
    editor.state.doc.descendants((node, p) => {
      if (node.type.name === 'tableOfContents' && pos === null) pos = p
    })
    if (pos === null) { toast('Insert a table of contents first'); return }
    const tocPos = pos
    editor.chain().focus().command(({ tr }) => {
      const node = tr.doc.nodeAt(tocPos)
      if (!node) return false
      tr.setNodeMarkup(tocPos, undefined, { ...node.attrs, items, updatedAt: Date.now() })
      return true
    }).run()
    toast('Table of contents updated')
  }

  function openFootnote() {
    if (!editor) return
    const pos = editor.state.selection.to
    savedSelectionRef.current = { from: pos, to: pos }
    setFootnoteEditId(null)
    setFootnoteText('')
    setFootnoteOpen(true)
  }

  function saveFootnote() {
    if (!editor) return
    const text = footnoteText.trim()
    if (!text) { toast('Enter footnote text'); return }
    if (footnoteEditId) {
      const { state, view } = editor
      let changed = false
      state.doc.descendants((node, pos) => {
        if (node.type.name === 'footnote' && node.attrs.id === footnoteEditId) {
          view.dispatch(state.tr.setNodeMarkup(pos, undefined, { ...node.attrs, text }))
          changed = true
        }
      })
      if (changed) toast('Footnote updated')
    } else {
      const id = `fn-${Date.now()}`
      const pos = savedSelectionRef.current?.to ?? editor.state.selection.to
      editor.chain().focus().setTextSelection(pos).insertContent({
        type: 'footnote',
        attrs: { id, text },
      }).run()
      toast('Footnote inserted')
    }
    setFootnoteOpen(false)
  }

  function deleteFootnote(id: string) {
    if (!editor) return
    const { state, view } = editor
    let target: { pos: number; size: number } | null = null
    state.doc.descendants((node, pos) => {
      if (node.type.name === 'footnote' && node.attrs.id === id) {
        target = { pos, size: node.nodeSize }
      }
    })
    if (target) {
      const t = target as { pos: number; size: number }
      view.dispatch(state.tr.delete(t.pos, t.pos + t.size))
      toast('Footnote deleted')
    }
    setFootnoteOpen(false)
  }

  function openFootnoteEdit(entry: { id: string; text: string }) {
    setFootnoteEditId(entry.id)
    setFootnoteText(entry.text)
    setFootnoteOpen(true)
  }

  function openComment() {
    if (!editor) return
    const { from, to } = editor.state.selection
    if (from === to) { toast('Select text first to add a comment'); return }
    savedSelectionRef.current = { from, to }
    setCommentText('')
    setCommentOpen(true)
  }

  function addComment() {
    if (!editor || !savedSelectionRef.current) return
    const text = commentText.trim()
    if (!text) { toast('Write a comment first'); return }
    const { from, to } = savedSelectionRef.current
    const id = `c-${Date.now()}`
    editor.chain().focus().setTextSelection({ from, to }).setMark('comment', {
      id,
      text,
      author: 'You',
      createdAt: Date.now(),
    }).run()
    setCommentOpen(false)
    setCommentsVisible(true)
    setCommentsOpen(true)
    toast('Comment added')
  }

  function removeComment(id: string) {
    if (!editor) return
    const { state, view } = editor
    const markType = state.schema.marks.comment
    const tr = state.tr
    let found = false
    state.doc.descendants((node, pos) => {
      if (!markType) return
      const mark = markType.isInSet(node.marks)
      if (mark && mark.attrs.id === id) {
        tr.removeMark(pos, pos + node.nodeSize, markType)
        found = true
      }
    })
    if (found) {
      view.dispatch(tr)
      toast('Comment removed')
    }
  }

  function scrollToComment(id: string) {
    if (!id) return
    const el = pageRef.current?.querySelector(`[data-comment-id="${CSS.escape(id)}"]`)
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  function openCaption() {
    if (!editor) return
    const { from, to } = editor.state.selection
    setCaptionText(from !== to ? editor.state.doc.textBetween(from, to, ' ') : '')
    savedSelectionRef.current = { from, to }
    setCaptionOpen(true)
  }

  function insertCaption() {
    if (!editor) return
    const text = captionText.trim()
    if (!text) { toast('Enter caption text'); return }
    const number = countParagraphStyle(editor.getJSON(), 'caption') + 1
    const label = /^(figure|table|equation)\b/i.test(text) ? text : `Figure ${number}: ${text}`
    insertBlockAtCursor({
      type: 'paragraph',
      attrs: { docStyle: 'caption' },
      content: [{ type: 'text', text: label }],
    })
    setCaptionOpen(false)
    toast('Caption inserted')
  }

  function insertCoverPage() {
    if (!editor) return
    const title = coverTitle.trim() || file.name
    const subtitle = coverSubtitle.trim()
    const date = formatToday()
    const center = { textAlign: 'center' }
    const nodes: JSONContent[] = []
    if (coverId === 'classic') {
      nodes.push({ type: 'paragraph', attrs: { ...center, docStyle: 'no-spacing' }, content: [{ type: 'text', text: ' ' }] })
      nodes.push({ type: 'heading', attrs: { level: 1, ...center }, content: [{ type: 'text', text: title }] })
      if (subtitle) nodes.push({ type: 'paragraph', attrs: { ...center, docStyle: 'subtitle' }, content: [{ type: 'text', text: subtitle }] })
      nodes.push({ type: 'paragraph', attrs: { ...center }, content: [{ type: 'text', text: `Agora Office · ${date}` }] })
    } else if (coverId === 'report') {
      nodes.push({ type: 'paragraph', attrs: { docStyle: 'caption' }, content: [{ type: 'text', text: 'AGORA OFFICE' }] })
      nodes.push({ type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: title }] })
      if (subtitle) nodes.push({ type: 'paragraph', attrs: { docStyle: 'subtitle' }, content: [{ type: 'text', text: subtitle }] })
      nodes.push({ type: 'paragraph', attrs: {}, content: [{ type: 'text', text: `Prepared ${date}` }] })
    } else {
      nodes.push({ type: 'paragraph', attrs: { docStyle: 'no-spacing' }, content: [{ type: 'text', text: ' ' }] })
      nodes.push({ type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: title }] })
      if (subtitle) nodes.push({ type: 'paragraph', attrs: { docStyle: 'subtitle' }, content: [{ type: 'text', text: subtitle }] })
      nodes.push({ type: 'paragraph', attrs: { docStyle: 'caption' }, content: [{ type: 'text', text: date }] })
    }
    nodes.push({ type: 'pageBreak' })
    editor.chain().focus().insertContentAt(0, nodes).run()
    setCoverOpen(false)
    toast('Cover page inserted')
  }

  function insertShape() {
    insertBlockAtCursor({
      type: 'shape',
      attrs: { kind: shapeKind, color: shapeColor, label: shapeLabel.trim() },
    })
    setShapeOpen(false)
    toast('Shape inserted')
  }

  function insertTextBox() {
    insertBlockAtCursor({
      type: 'textBox',
      attrs: { variant: textboxVariant },
      content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Type here…' }] }],
    })
    setTextboxOpen(false)
    toast('Text box inserted')
  }

  function insertSymbol(symbol: string) {
    editor?.chain().focus().insertContent(symbol).run()
    setSymbolOpen(false)
  }

  function insertDate() {
    editor?.chain().focus().insertContent(formatToday()).run()
    toast('Date inserted')
  }

  function toggleReadAloud() {
    if (!editor) return
    if (!('speechSynthesis' in window)) { toast('Read aloud is not supported in this browser'); return }
    if (speaking) {
      window.speechSynthesis.cancel()
      setSpeaking(false)
      return
    }
    const text = editor.getText().trim()
    if (!text) { toast('Nothing to read'); return }
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.rate = 1
    utterance.onend = () => setSpeaking(false)
    utterance.onerror = () => setSpeaking(false)
    window.speechSynthesis.cancel()
    window.speechSynthesis.speak(utterance)
    setSpeaking(true)
    toast('Reading aloud')
  }

  function handleAction(action: string, value?: string) {
    if (!editor) return
    const chain = editor.chain().focus()
    switch (action) {
      case 'cut': void cutSelection(); break
      case 'copy': void copySelection(); break
      case 'paste': void pasteText(); break
      case 'formatPainter': toggleFormatPainter(); break
      case 'fontFamily': if (value) chain.setFontFamily(value).run(); break
      case 'fontSize': if (value) chain.setFontSize(value).run(); break
      case 'growFont': stepFont(2); break
      case 'shrinkFont': stepFont(-2); break
      case 'bold': chain.toggleBold().run(); break
      case 'italic': chain.toggleItalic().run(); break
      case 'underline': chain.toggleUnderline().run(); break
      case 'strike': chain.toggleStrike().run(); break
      case 'textColor': if (value) chain.setColor(value).run(); break
      case 'highlight': if (value) chain.setHighlight({ color: value }).run(); break
      case 'superscript': chain.toggleSuperscript().run(); break
      case 'subscript': chain.toggleSubscript().run(); break
      case 'clearFormatting':
        chain.unsetAllMarks().clearNodes().run()
        toast('Formatting cleared')
        break
      case 'changeCase': if (value) changeCase(value); break
      case 'bulletList': chain.toggleBulletList().run(); break
      case 'orderedList': chain.toggleOrderedList().run(); break
      case 'decreaseListIndent': chain.liftListItem('listItem').run(); break
      case 'increaseListIndent': chain.sinkListItem('listItem').run(); break
      case 'alignLeft': chain.setTextAlign('left').run(); break
      case 'alignCenter': chain.setTextAlign('center').run(); break
      case 'alignRight': chain.setTextAlign('right').run(); break
      case 'alignJustify': chain.setTextAlign('justify').run(); break
      case 'lineSpacing':
        if (value) chain.setLineHeight(value).run()
        break
      case 'paragraphStyle': if (value) applyParagraphStyle(value); break
      case 'decreaseParagraphIndent': adjustParagraphIndent(-1); break
      case 'increaseParagraphIndent': adjustParagraphIndent(1); break
      case 'insertImage': imageRef.current?.click(); break
      case 'insertLink': insertLink(); break
      case 'pageBreak': insertPageBreak(); break
      case 'tableAddRow': chain.addRowAfter().run(); break
      case 'tableAddCol': chain.addColumnAfter().run(); break
      case 'tableMerge': chain.mergeCells().run(); break
      case 'tableDeleteRow': chain.deleteRow().run(); break
      case 'tableDeleteCol': chain.deleteColumn().run(); break
      case 'selectAll': chain.selectAll().run(); break
      case 'insertDate': insertDate(); break
      case 'horizontalRule':
        insertBlockAtCursor({ type: 'horizontalRule' })
        toast('Horizontal line inserted')
        break
      case 'insertToc': insertToc(); break
      case 'updateToc': updateToc(); break
      case 'readAloud': toggleReadAloud(); break
      case 'toggleComments':
        setCommentsVisible((visible) => {
          const next = !visible
          if (next) setCommentsOpen(true)
          return next
        })
        break
      case 'toggleReadOnly':
        updateSettings({ readOnly: !settings.readOnly })
        toast(settings.readOnly ? 'Editing unlocked' : 'Document set to read-only')
        break
      case 'viewMode':
        if (value === 'print' || value === 'web' || value === 'read') setViewMode(value)
        break
      case 'toggleRuler': setShowRuler((v) => !v); break
      case 'toggleGrid': setShowGrid((v) => !v); break
      case 'toggleOutline': setOutlineOpen((v) => !v); break
      case 'zoomIn': {
        const next = ZOOM_STEPS.find((step) => step > zoom) ?? Math.min(200, zoom + 10)
        setZoom(next)
        break
      }
      case 'zoomOut': {
        const previous = [...ZOOM_STEPS].reverse().find((step) => step < zoom) ?? Math.max(50, zoom - 10)
        setZoom(previous)
        break
      }
      case 'zoomReset': setZoom(100); break
      case 'setZoom': if (value) setZoom(Number(value)); break
      default: break
    }
  }

  function handleOpen(dialog: string) {
    switch (dialog) {
      case 'table': setTableOpen(true); break
      case 'setup': setSetupDraft(settings); setSetupOpen(true); break
      case 'cover':
        setCoverTitle(file.name.replace(/\.[^.]+$/, ''))
        setCoverSubtitle('')
        setCoverOpen(true)
        break
      case 'shape': setShapeOpen(true); break
      case 'textbox': setTextboxOpen(true); break
      case 'symbol': setSymbolOpen(true); break
      case 'comment': openComment(); break
      case 'footnote': openFootnote(); break
      case 'caption': openCaption(); break
      case 'wordCount': setWordCountOpen(true); break
      case 'watermark': setWatermarkDraft(settings.watermark); setWatermarkOpen(true); break
      default: break
    }
  }

  function onPageClick(e: React.MouseEvent) {
    const target = e.target as HTMLElement
    const tocRow = target.closest('[data-toc-index]') as HTMLElement | null
    if (tocRow) {
      const idx = Number(tocRow.dataset.tocIndex)
      pageRef.current?.querySelectorAll('h1,h2,h3')[idx]?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return
    }
    const commentEl = target.closest('[data-comment-id]') as HTMLElement | null
    if (commentEl) {
      setCommentsVisible(true)
      setCommentsOpen(true)
      scrollToComment(commentEl.dataset.commentId ?? '')
      return
    }
    const fnEl = target.closest('[data-footnote-id]') as HTMLElement | null
    if (fnEl) {
      const entry = metrics.footnotes.find((item) => item.id === fnEl.dataset.footnoteId)
      if (entry) {
        setFootnoteEditId(entry.id)
        setFootnoteText(entry.text)
        setFootnoteOpen(true)
      }
    }
  }

  // ---------------------------------------------------------------- find
  const matchCount = useMemo(() => {
    if (!findText || !editor) return 0
    const text = editor.getText()
    if (matchCase) return text.split(findText).length - 1
    const re = new RegExp(escapeRegExp(findText), 'gi')
    return (text.match(re) ?? []).length
  }, [findText, matchCase, revision, editor])

  function replaceAll() {
    if (!editor) return
    if (!findText) { toast('Enter text to find'); return }
    const result = replaceTextInDoc(editor.getJSON(), findText, replaceText, matchCase)
    if (result.count > 0) {
      editor.commands.setContent(result.doc, { emitUpdate: true })
      toast(`Replaced ${result.count} ${result.count === 1 ? 'match' : 'matches'}`)
      setFindOpen(false)
    } else {
      toast(`No matches for “${findText}”`)
    }
  }

  // ---------------------------------------------------------------- templates
  function applyTemplate(html: string) {
    editor?.commands.setContent(html, { emitUpdate: true })
    setTemplatesOpen(false)
    toast('Template applied')
  }

  // ---------------------------------------------------------------- export
  function currentHtml(): string {
    return editor?.getHTML() ?? data.html ?? ''
  }

  function exportExtras(): { css: string; html: string } {
    const notes = metrics.footnotes
    return {
      css: `.doc-footnote-ref::after{counter-increment:fn;content:counter(fn)}body{counter-reset:fn}.doc-toc{border-top:2px solid #333;padding:10px 0}.doc-toc-row{display:flex;gap:6px}.doc-toc-leader{flex:1;border-bottom:1px dotted #999}.doc-footnotes{border-top:1px solid #999;margin-top:24px;padding-top:8px;font-size:11px}`,
      html: notes.length
        ? `<section class="doc-footnotes">${notes.map((n) => `<p>${n.number}. ${escapeHtml(n.text)}</p>`).join('')}</section>`
        : '',
    }
  }

  function exportHTML() {
    const extras = exportExtras()
    const watermark = settings.watermark.trim()
      ? `<div style="position:fixed;inset:0;display:flex;align-items:center;justify-content:center;font-size:88px;color:rgba(0,0,0,.07);transform:rotate(-30deg);pointer-events:none">${escapeHtml(settings.watermark)}</div>`
      : ''
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(file.name)}</title><style>body{font-family:Georgia,serif;max-width:800px;margin:40px auto;line-height:1.7;color:#222}h1{font-size:32px}h2{font-size:24px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #ccc;padding:8px}${extras.css}</style></head><body>${watermark}${currentHtml()}${extras.html}</body></html>`
    download(`${file.name}.html`, html, 'text/html')
  }

  function exportDoc() {
    const extras = exportExtras()
    const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><title>${escapeHtml(file.name)}</title><style>@page{size:${settings.paper === 'letter' ? 'Letter' : 'A4'} ${settings.orientation};margin:${MARGIN_PRINT[settings.margins]}}${extras.css}</style></head><body>${currentHtml()}${extras.html}</body></html>`
    download(`${file.name}.doc`, html, 'application/msword')
    toast('Downloaded Word-compatible .doc')
  }

  async function importDocument(files: FileList | null) {
    const selected = files?.[0]
    if (!selected) return
    setImporting(true)
    try {
      const isHtml = /\.html?$/i.test(selected.name)
      let html: string
      if (isHtml) {
        html = await selected.text()
      } else if (engine?.engine.available) {
        toast(`Converting with ${engine.engine.name}…`)
        html = await engineService.importDocumentToHtml(selected)
      } else {
        toast('DOCX/ODT import needs the OpenOffice engine. Open “Engine” in the dashboard header.')
        return
      }
      editor?.commands.setContent(cleanImportedHtml(html), { emitUpdate: true })
      toast(isHtml ? 'HTML imported' : `${engine?.engine.name ?? 'Engine'} imported ${selected.name}`)
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Import failed')
    } finally {
      setImporting(false)
    }
  }

  async function exportWithEngine(target: string) {
    if (!editor || !engine) return
    setExportOpen(false)
    try {
      toast(`Rendering ${target.toUpperCase()} with ${engine.engine.name}…`)
      const extras = exportExtras()
      const styled = `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(file.name)}</title>
<style>
  @page { size: ${settings.paper === 'letter' ? 'Letter' : 'A4'} ${settings.orientation}; margin: ${MARGIN_PRINT[settings.margins]}; }
  body { font-family: Georgia, 'Times New Roman', serif; font-size: 11pt; line-height: 1.6; color: #222; }
  h1 { font-size: 24pt; } h2 { font-size: 18pt; } h3 { font-size: 13pt; }
  table { border-collapse: collapse; width: 100%; } td, th { border: 1px solid #bbb; padding: 5pt; }
  blockquote { border-left: 2pt solid #7A1F1F; padding-left: 10pt; color: #555; }
  img { max-width: 100%; }
  ${extras.css}
</style></head><body>${editor.getHTML()}${extras.html}</body></html>`
      const blob = await engineService.htmlFile(styled, file.name, target)
      engineService.download(`${file.name}.${target}`, blob)
      toast(`${target.toUpperCase()} exported with ${engine.engine.name}`)
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Export failed')
    }
  }

  const engineTargets = engine?.engine.available ? engine.capabilities.convert : []
  const canExport = (target: string) => engineTargets.includes(target)
  const wordLabel = `${metrics.words} ${metrics.words === 1 ? 'word' : 'words'}`
  const readingMinutes = metrics.words ? Math.max(1, Math.ceil(metrics.words / 200)) : 0

  // ---------------------------------------------------------------- render
  return (
    <div className={`editor view-${viewMode} ${settings.readOnly ? 'is-readonly' : ''}`}>
      <div className="editor-topbar">
        <button className="btn icon ghost" onClick={onBack} aria-label="Back to files"><Icon name="back" size={17} /></button>
        <span className="brand-mark" style={{ width: 26, height: 26, fontSize: 15 }}>A</span>
        <input
          className="doc-title-input"
          value={titleDraft}
          onChange={(e) => setTitleDraft(e.target.value)}
          onBlur={() => { if (titleDraft.trim() && titleDraft !== file.name) onRename(titleDraft.trim()) }}
          onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }}
          aria-label="Document title"
        />
        <span className={`save-pill ${saveState}`}>
          <span className="dot" />
          {saveState === 'saving' ? 'Saving…' : saveState === 'dirty' ? 'Unsaved changes' : 'Saved'}
        </span>
        <div className="spacer" style={{ flex: 1 }} />
        <div className="topbar-actions">
        <button className="btn icon ghost" onClick={() => editor?.chain().focus().undo().run()} aria-label="Undo" title="Undo"><Icon name="undo" size={16} /></button>
        <button className="btn icon ghost" onClick={() => editor?.chain().focus().redo().run()} aria-label="Redo" title="Redo"><Icon name="redo" size={16} /></button>
        <button className="btn icon ghost" onClick={() => setFindOpen(true)} aria-label="Find and replace" title="Find & replace"><Icon name="replace" size={16} /></button>
        <button className={`btn icon ghost ${outlineOpen ? 'on' : ''}`} onClick={() => setOutlineOpen((v) => !v)} aria-label="Document outline" title="Outline"><Icon name="outline" size={16} /></button>
        <button className="btn icon ghost" onClick={() => setTemplatesOpen(true)} aria-label="Templates" title="Templates"><Icon name="template" size={16} /></button>
        <button className="btn icon ghost" onClick={() => { setSetupDraft(settings); setSetupOpen(true) }} aria-label="Page setup" title="Page setup"><Icon name="headerFooter" size={16} /></button>
        <button className="btn ghost" onClick={() => importRef.current?.click()} disabled={importing}>
          <Icon name="upload" size={15} /> <span className="hide-sm">{importing ? 'Importing…' : 'Import'}</span>
        </button>
        <input
          ref={importRef}
          type="file"
          accept=".docx,.doc,.odt,.rtf,.html,.htm"
          style={{ display: 'none' }}
          onChange={(e) => { void importDocument(e.target.files); e.target.value = '' }}
        />
        <span style={{ width: 1, height: 22, background: 'var(--line)' }} />
        <div className="menu-wrap">
          <button className="btn outline" onClick={() => setExportOpen((v) => !v)}>
            <Icon name="download" size={15} /> Export
          </button>
          {exportOpen && (
            <div className="menu" onMouseLeave={() => setExportOpen(false)}>
              {canExport('pdf') && (
                <button onClick={() => void exportWithEngine('pdf')}><Icon name="print" size={14} /> PDF · {engine?.engine.name}</button>
              )}
              {canExport('docx') && (
                <button onClick={() => void exportWithEngine('docx')}><Icon name="doc" size={14} /> DOCX · {engine?.engine.name}</button>
              )}
              {canExport('odt') && (
                <button onClick={() => void exportWithEngine('odt')}><Icon name="doc" size={14} /> ODT · {engine?.engine.name}</button>
              )}
              <button onClick={() => { exportDoc(); setExportOpen(false) }}><Icon name="doc" size={14} /> Word (.doc)</button>
              <button onClick={() => { setExportOpen(false); setTimeout(() => window.print(), 60) }}><Icon name="print" size={14} /> Print / PDF</button>
              <button onClick={() => { exportHTML(); setExportOpen(false) }}><Icon name="download" size={14} /> HTML</button>
            </div>
          )}
        </div>
        <button className="btn primary" onClick={() => { persist(editor); toast('Document saved') }}>
          <Icon name="save" size={15} /> Save
        </button>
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
          <div className="mobile-menu" role="menu" aria-label="Document actions">
            <button role="menuitem" onClick={() => { setMobileMenuOpen(false); editor?.chain().focus().undo().run() }}><Icon name="undo" size={16} /> Undo</button>
            <button role="menuitem" onClick={() => { setMobileMenuOpen(false); editor?.chain().focus().redo().run() }}><Icon name="redo" size={16} /> Redo</button>
            <button role="menuitem" onClick={() => { setMobileMenuOpen(false); setFindOpen(true) }}><Icon name="replace" size={16} /> Find &amp; replace</button>
            <button role="menuitem" onClick={() => { setMobileMenuOpen(false); setOutlineOpen((v) => !v) }}><Icon name="outline" size={16} /> Outline</button>
            <button role="menuitem" onClick={() => { setMobileMenuOpen(false); setTemplatesOpen(true) }}><Icon name="template" size={16} /> Templates</button>
            <button role="menuitem" onClick={() => { setMobileMenuOpen(false); setSetupDraft(settings); setSetupOpen(true) }}><Icon name="headerFooter" size={16} /> Page setup</button>
            <button role="menuitem" onClick={() => { setMobileMenuOpen(false); importRef.current?.click() }}><Icon name="upload" size={16} /> Import file</button>
            <button role="menuitem" onClick={() => { setMobileMenuOpen(false); persist(editor); toast('Document saved') }}><Icon name="save" size={16} /> Save document</button>
            <div className="sep" />
            {canExport('pdf') && <button role="menuitem" onClick={() => { setMobileMenuOpen(false); void exportWithEngine('pdf') }}><Icon name="print" size={16} /> Export PDF</button>}
            {canExport('docx') && <button role="menuitem" onClick={() => { setMobileMenuOpen(false); void exportWithEngine('docx') }}><Icon name="doc" size={16} /> Export DOCX</button>}
            {canExport('odt') && <button role="menuitem" onClick={() => { setMobileMenuOpen(false); void exportWithEngine('odt') }}><Icon name="doc" size={16} /> Export ODT</button>}
            <button role="menuitem" onClick={() => { setMobileMenuOpen(false); exportDoc() }}><Icon name="doc" size={16} /> Word (.doc)</button>
            <button role="menuitem" onClick={() => { setMobileMenuOpen(false); setTimeout(() => window.print(), 60) }}><Icon name="print" size={16} /> Print / PDF</button>
            <button role="menuitem" onClick={() => { setMobileMenuOpen(false); exportHTML() }}><Icon name="download" size={16} /> Export HTML</button>
          </div>
        </>
      )}

      <DocRibbon
        editor={editor}
        tab={tab}
        onTab={setTab}
        active={ribbonActive}
        blockValue={blockValue}
        fontSize={fontSizeValue}
        fontFamily={fontFamilyValue}
        settings={settings}
        zoom={zoom}
        onAction={handleAction}
        onOpen={handleOpen}
        onSetting={updateSettings}
      />

      {viewMode === 'read' && (
        <button className="btn outline read-exit" onClick={() => setViewMode('print')} aria-label="Exit read mode">
          Exit read mode
        </button>
      )}

      <div className="doc-main">
        {outlineOpen && (
          <aside className="outline-panel" aria-label="Document outline">
            <div className="outline-head">
              <span>Outline</span>
              <button className="btn icon sm ghost" onClick={() => setOutlineOpen(false)} aria-label="Close outline"><Icon name="x" size={13} /></button>
            </div>
            {metrics.headings.length === 0 ? (
              <p className="outline-empty">Add headings (H1–H3) and they will appear here.</p>
            ) : (
              metrics.headings.map((h, i) => (
                <button
                  key={i}
                  className={`outline-item lvl-${h.level}`}
                  onClick={() => {
                    const els = pageRef.current?.querySelectorAll('h1,h2,h3')
                    els?.[h.index]?.scrollIntoView({ behavior: 'smooth', block: 'center' })
                  }}
                >
                  {h.text}
                </button>
              ))
            )}
            <div className="outline-meta">
              {wordLabel} · {metrics.pages} {metrics.pages === 1 ? 'page' : 'pages'}
            </div>
          </aside>
        )}

        <div className="doc-scroll">
          {settings.readOnly && (
            <div className="doc-protected-banner" role="status">
              <span>Editing is restricted — this document is read-only.</span>
              <button className="btn sm outline" onClick={() => updateSettings({ readOnly: false })} aria-label="Unlock editing">Unlock editing</button>
            </div>
          )}
          {showRuler && (
            <div className="doc-ruler" aria-label="Ruler" style={{ maxWidth: pageWidth }}>
              {Array.from({ length: 41 }, (_, i) => (
                <span key={i} className={i % 5 === 0 ? 'ruler-tick major' : 'ruler-tick'} />
              ))}
            </div>
          )}
          <div style={{ transform: `scale(${zoom / 100})`, transformOrigin: 'top center', transition: 'transform 0.15s ease' }}>
            <div
              className={`page-sheet ${showGrid ? 'show-grid' : ''} ${commentsVisible ? '' : 'comments-hidden'}`}
              data-theme={settings.theme}
              data-spacing={settings.paragraphSpacing}
              data-columns={settings.columns}
              data-hyphenation={settings.hyphenation ? 'true' : 'false'}
              data-line-numbers={settings.lineNumbers ? 'true' : 'false'}
              data-border={settings.pageBorder}
              style={{ maxWidth: pageWidth, backgroundColor: settings.pageColor || '#ffffff' }}
            >
              {settings.watermark.trim() !== '' && (
                <div className="doc-watermark" aria-hidden="true">{settings.watermark}</div>
              )}
              {settings.header.trim() !== '' && (
                <div className="doc-header" style={{ padding: `22px ${pad}px 0` }}>{settings.header}</div>
              )}
              <div
                className="page"
                ref={pageRef}
                onClick={onPageClick}
                style={{ padding: `${pad}px ${pad}px`, minHeight: pageMinHeight }}
              >
                <EditorContent editor={editor} />
              </div>
              {metrics.footnotes.length > 0 && (
                <div className="doc-footnotes" style={{ padding: `10px ${pad}px 16px` }} aria-label="Footnotes">
                  {metrics.footnotes.map((fn) => (
                    <div
                      key={fn.id}
                      className="doc-footnote-item"
                      role="button"
                      tabIndex={0}
                      onClick={() => openFootnoteEdit(fn)}
                      onKeyDown={(e) => { if (e.key === 'Enter') openFootnoteEdit(fn) }}
                    >
                      <span className="doc-footnote-number">{fn.number}</span>
                      <span>{fn.text}</span>
                    </div>
                  ))}
                </div>
              )}
              <div className="doc-footer" style={{ padding: `0 ${pad}px 22px` }}>
                <span>{settings.footer}</span>
                {settings.showPageNumbers && <span>Page 1 of {metrics.pages}</span>}
              </div>
            </div>
          </div>
        </div>

        {commentsVisible && commentsOpen && (
          <aside className="comments-panel" aria-label="Comments">
            <div className="outline-head">
              <span>Comments ({metrics.comments.length})</span>
              <button className="btn icon sm ghost" onClick={() => setCommentsOpen(false)} aria-label="Close comments"><Icon name="x" size={13} /></button>
            </div>
            {metrics.comments.length === 0 ? (
              <p className="outline-empty">Select text and choose New comment to start a discussion.</p>
            ) : (
              metrics.comments.map((comment) => (
                <div key={comment.id} className="comment-card">
                  <div className="comment-meta">{comment.author}</div>
                  <p>{comment.text}</p>
                  <div className="comment-actions">
                    <button className="btn sm ghost" onClick={() => scrollToComment(comment.id)}>Show</button>
                    <button className="btn sm ghost" onClick={() => removeComment(comment.id)} aria-label={`Delete comment ${comment.id}`}>Delete</button>
                  </div>
                </div>
              ))
            )}
          </aside>
        )}
      </div>

      <div className="doc-statusbar">
        <span>{wordLabel}</span>
        <span>{metrics.chars} characters</span>
        <span>{metrics.pages} {metrics.pages === 1 ? 'page' : 'pages'}</span>
        <span className="hide-sm">{settings.paper.toUpperCase()} · {settings.orientation} · {settings.margins} margins</span>
        <span className="hide-sm">{settings.theme} theme</span>
        <span style={{ marginLeft: 'auto' }}>Agora Docs · TipTap JSON · autosaved locally</span>
      </div>

      {/* ---------------------------------------------------- find */}
      {findOpen && (
        <div className="modal-backdrop" onClick={() => setFindOpen(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3>Find and replace</h3>
            <p>{matchCount} {matchCount === 1 ? 'match' : 'matches'} in this document.</p>
            <label className="form-label">Find</label>
            <input className="field" autoFocus value={findText} onChange={(e) => setFindText(e.target.value)} placeholder="Text to find" aria-label="Find text" />
            <div style={{ height: 10 }} />
            <label className="form-label">Replace with</label>
            <input className="field" value={replaceText} onChange={(e) => setReplaceText(e.target.value)} placeholder="Replacement text" aria-label="Replace text" />
            <label className="check-row">
              <input type="checkbox" checked={matchCase} onChange={(e) => setMatchCase(e.target.checked)} /> Match case
            </label>
            <div className="modal-actions">
              <button className="btn outline" onClick={() => setFindOpen(false)}>Cancel</button>
              <button className="btn primary" onClick={replaceAll} disabled={!findText}>Replace all</button>
            </div>
          </div>
        </div>
      )}

      {/* ---------------------------------------------------- page setup */}
      {setupOpen && (
        <div className="modal-backdrop" onClick={() => setSetupOpen(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3>Page setup</h3>
            <p>Applies to the screen page and to Print / PDF.</p>
            <div className="form-grid">
              <label className="form-row">
                <span>Paper size</span>
                <select className="select" value={setupDraft.paper} onChange={(e) => setSetupDraft({ ...setupDraft, paper: e.target.value as DocSettings['paper'] })}>
                  <option value="a4">A4</option>
                  <option value="letter">Letter</option>
                </select>
              </label>
              <label className="form-row">
                <span>Orientation</span>
                <select className="select" value={setupDraft.orientation} onChange={(e) => setSetupDraft({ ...setupDraft, orientation: e.target.value as DocSettings['orientation'] })}>
                  <option value="portrait">Portrait</option>
                  <option value="landscape">Landscape</option>
                </select>
              </label>
              <label className="form-row">
                <span>Margins</span>
                <select className="select" value={setupDraft.margins} onChange={(e) => setSetupDraft({ ...setupDraft, margins: e.target.value as DocSettings['margins'] })}>
                  <option value="narrow">Narrow (12 mm)</option>
                  <option value="normal">Normal (20 mm)</option>
                  <option value="wide">Wide (30 mm)</option>
                </select>
              </label>
              <label className="check-row" style={{ marginTop: 4 }}>
                <input type="checkbox" checked={setupDraft.showPageNumbers} onChange={(e) => setSetupDraft({ ...setupDraft, showPageNumbers: e.target.checked })} /> Show page numbers
              </label>
            </div>
            <label className="form-label" style={{ marginTop: 14 }}>Header</label>
            <input className="field" value={setupDraft.header} onChange={(e) => setSetupDraft({ ...setupDraft, header: e.target.value })} placeholder="CSC 301 · Lecture notes" />
            <label className="form-label" style={{ marginTop: 10 }}>Footer</label>
            <input className="field" value={setupDraft.footer} onChange={(e) => setSetupDraft({ ...setupDraft, footer: e.target.value })} placeholder="Dr. Ada Obi · Department of Computer Science" />
            <div className="modal-actions">
              <button className="btn outline" onClick={() => setSetupOpen(false)}>Cancel</button>
              <button className="btn primary" onClick={() => { updateSettings(setupDraft); setSetupOpen(false); toast('Page setup applied') }}>Apply</button>
            </div>
          </div>
        </div>
      )}

      {/* ---------------------------------------------------- templates */}
      {templatesOpen && (
        <div className="modal-backdrop" onClick={() => setTemplatesOpen(false)}>
          <div className="modal wide" onClick={(e) => e.stopPropagation()}>
            <h3>Start from a template</h3>
            <p>Applying a template replaces the current content. Your current text will be lost.</p>
            <div className="template-grid">
              {TEMPLATES.map((t) => (
                <button key={t.id} className="template-card" onClick={() => applyTemplate(t.html)}>
                  <span className="template-icon"><Icon name={t.id === 'blank' ? 'doc' : t.id === 'notes' ? 'cap' : t.id === 'assignment' ? 'pencil' : t.id === 'report' ? 'chart' : 'users'} size={18} /></span>
                  <strong>{t.name}</strong>
                  <span>{t.desc}</span>
                </button>
              ))}
            </div>
            <div className="modal-actions">
              <button className="btn outline" onClick={() => setTemplatesOpen(false)}>Cancel</button>
            </div>
          </div>
        </div>
      )}

      {/* ---------------------------------------------------- insert table */}
      {tableOpen && (
        <div className="modal-backdrop" onClick={() => setTableOpen(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3>Insert table</h3>
            <p>Choose the number of rows and columns.</p>
            <div className="form-grid two">
              <label className="form-row">
                <span>Rows</span>
                <input className="field" type="number" min={1} max={30} value={tableRows} onChange={(e) => setTableRows(Number(e.target.value))} />
              </label>
              <label className="form-row">
                <span>Columns</span>
                <input className="field" type="number" min={1} max={12} value={tableCols} onChange={(e) => setTableCols(Number(e.target.value))} />
              </label>
            </div>
            <label className="check-row" style={{ marginTop: 12 }}>
              <input type="checkbox" checked={tableHeader} onChange={(e) => setTableHeader(e.target.checked)} /> Include header row
            </label>
            <div className="modal-actions">
              <button className="btn outline" onClick={() => setTableOpen(false)}>Cancel</button>
              <button className="btn primary" onClick={insertTable}>Insert table</button>
            </div>
          </div>
        </div>
      )}

      {/* ---------------------------------------------------- watermark */}
      {watermarkOpen && (
        <div className="modal-backdrop" onClick={() => setWatermarkOpen(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3>Watermark</h3>
            <p>Shown behind the page content on screen and in the exported HTML.</p>
            <label className="form-label">Watermark text</label>
            <input className="field" autoFocus value={watermarkDraft} onChange={(e) => setWatermarkDraft(e.target.value)} placeholder="DRAFT" aria-label="Watermark text" />
            <div className="modal-actions">
              <button className="btn outline" onClick={() => { updateSettings({ watermark: '' }); setWatermarkOpen(false); toast('Watermark removed') }}>Remove</button>
              <button className="btn outline" onClick={() => setWatermarkOpen(false)}>Cancel</button>
              <button className="btn primary" onClick={() => { updateSettings({ watermark: watermarkDraft }); setWatermarkOpen(false); toast('Watermark applied') }}>Apply</button>
            </div>
          </div>
        </div>
      )}

      {/* ---------------------------------------------------- cover page */}
      {coverOpen && (
        <div className="modal-backdrop" onClick={() => setCoverOpen(false)}>
          <div className="modal wide" onClick={(e) => e.stopPropagation()}>
            <h3>Cover page</h3>
            <p>Inserts a cover page at the start of the document with a page break after it.</p>
            <div className="template-grid" style={{ marginBottom: 14 }}>
              {COVER_TEMPLATES.map((cover) => (
                <button
                  key={cover.id}
                  className={`template-card ${coverId === cover.id ? 'on' : ''}`}
                  onClick={() => setCoverId(cover.id)}
                  aria-label={`Cover template ${cover.label}`}
                >
                  <strong>{cover.label}</strong>
                  <span>{cover.desc}</span>
                </button>
              ))}
            </div>
            <label className="form-label">Title</label>
            <input className="field" value={coverTitle} onChange={(e) => setCoverTitle(e.target.value)} aria-label="Cover title" />
            <label className="form-label" style={{ marginTop: 10 }}>Subtitle</label>
            <input className="field" value={coverSubtitle} onChange={(e) => setCoverSubtitle(e.target.value)} placeholder="Course · Department · 2025/2026" aria-label="Cover subtitle" />
            <div className="modal-actions">
              <button className="btn outline" onClick={() => setCoverOpen(false)}>Cancel</button>
              <button className="btn primary" onClick={insertCoverPage}>Insert cover page</button>
            </div>
          </div>
        </div>
      )}

      {/* ---------------------------------------------------- shape */}
      {shapeOpen && (
        <div className="modal-backdrop" onClick={() => setShapeOpen(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3>Insert shape</h3>
            <div className="choice-grid">
              {SHAPE_KINDS.map((shape) => (
                <button
                  key={shape.value}
                  className={`choice-btn ${shapeKind === shape.value ? 'on' : ''}`}
                  onClick={() => setShapeKind(shape.value)}
                  aria-label={`Shape ${shape.label}`}
                >
                  {shape.label}
                </button>
              ))}
            </div>
            <label className="form-label" style={{ marginTop: 12 }}>Colour</label>
            <div className="swatch-row">
              {SHAPE_COLORS.map((color) => (
                <button
                  key={color.value}
                  type="button"
                  className={`swatch ${shapeColor === color.value ? 'on' : ''}`}
                  style={{ backgroundColor: color.value }}
                  onClick={() => setShapeColor(color.value)}
                  aria-label={`Shape colour ${color.label}`}
                  title={color.label}
                />
              ))}
            </div>
            <label className="form-label" style={{ marginTop: 12 }}>Label (optional)</label>
            <input className="field" value={shapeLabel} onChange={(e) => setShapeLabel(e.target.value)} placeholder="Process step" aria-label="Shape label" />
            <div className="modal-actions">
              <button className="btn outline" onClick={() => setShapeOpen(false)}>Cancel</button>
              <button className="btn primary" onClick={insertShape}>Insert shape</button>
            </div>
          </div>
        </div>
      )}

      {/* ---------------------------------------------------- text box */}
      {textboxOpen && (
        <div className="modal-backdrop" onClick={() => setTextboxOpen(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3>Text box</h3>
            <p>Adds an editable box that stays with the document flow.</p>
            <label className="form-label">Style</label>
            <select className="field" value={textboxVariant} onChange={(e) => setTextboxVariant(e.target.value)} aria-label="Text box style">
              {TEXTBOX_VARIANTS.map((variant) => (
                <option key={variant.value} value={variant.value}>{variant.label}</option>
              ))}
            </select>
            <div className="modal-actions">
              <button className="btn outline" onClick={() => setTextboxOpen(false)}>Cancel</button>
              <button className="btn primary" onClick={insertTextBox}>Insert text box</button>
            </div>
          </div>
        </div>
      )}

      {/* ---------------------------------------------------- symbol */}
      {symbolOpen && (
        <div className="modal-backdrop" onClick={() => setSymbolOpen(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3>Insert symbol</h3>
            <p>Pick a symbol to insert at the cursor.</p>
            <div className="symbol-grid">
              {SYMBOLS.map((symbol) => (
                <button
                  key={symbol}
                  className="symbol-btn"
                  onClick={() => insertSymbol(symbol)}
                  aria-label={`Insert ${symbol}`}
                  title={symbol}
                >
                  {symbol}
                </button>
              ))}
            </div>
            <div className="modal-actions">
              <button className="btn outline" onClick={() => setSymbolOpen(false)}>Close</button>
            </div>
          </div>
        </div>
      )}

      {/* ---------------------------------------------------- comment */}
      {commentOpen && (
        <div className="modal-backdrop" onClick={() => setCommentOpen(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3>New comment</h3>
            <p>Anchored to the selected text. Comments stay with the document.</p>
            <label className="form-label">Comment</label>
            <textarea className="field" rows={3} autoFocus value={commentText} onChange={(e) => setCommentText(e.target.value)} placeholder="Suggest an improvement…" aria-label="Comment text" />
            <div className="modal-actions">
              <button className="btn outline" onClick={() => setCommentOpen(false)}>Cancel</button>
              <button className="btn primary" onClick={addComment} disabled={!commentText.trim()}>Add comment</button>
            </div>
          </div>
        </div>
      )}

      {/* ---------------------------------------------------- footnote */}
      {footnoteOpen && (
        <div className="modal-backdrop" onClick={() => setFootnoteOpen(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3>{footnoteEditId ? 'Edit footnote' : 'Insert footnote'}</h3>
            <p>{footnoteEditId ? 'Update or remove this footnote.' : 'A numbered reference is inserted at the cursor and listed below the page content.'}</p>
            <label className="form-label">Footnote text</label>
            <textarea className="field" rows={3} autoFocus value={footnoteText} onChange={(e) => setFootnoteText(e.target.value)} placeholder="Source, clarification or aside…" aria-label="Footnote text" />
            <div className="modal-actions">
              {footnoteEditId && (
                <button className="btn outline" onClick={() => deleteFootnote(footnoteEditId)} aria-label="Delete footnote">Delete</button>
              )}
              <button className="btn outline" onClick={() => setFootnoteOpen(false)}>Cancel</button>
              <button className="btn primary" onClick={saveFootnote} disabled={!footnoteText.trim()}>
                {footnoteEditId ? 'Save footnote' : 'Insert footnote'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ---------------------------------------------------- caption */}
      {captionOpen && (
        <div className="modal-backdrop" onClick={() => setCaptionOpen(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3>Insert caption</h3>
            <p>Captions are numbered automatically from existing caption paragraphs.</p>
            <label className="form-label">Caption text</label>
            <input className="field" autoFocus value={captionText} onChange={(e) => setCaptionText(e.target.value)} placeholder="Attendance by course" aria-label="Caption text" />
            <div className="modal-actions">
              <button className="btn outline" onClick={() => setCaptionOpen(false)}>Cancel</button>
              <button className="btn primary" onClick={insertCaption} disabled={!captionText.trim()}>Insert caption</button>
            </div>
          </div>
        </div>
      )}

      {/* ---------------------------------------------------- word count */}
      {wordCountOpen && (
        <div className="modal-backdrop" onClick={() => setWordCountOpen(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3>Word count</h3>
            <div className="stats-grid">
              <div><strong>{metrics.pages}</strong><span>Pages</span></div>
              <div><strong>{metrics.words}</strong><span>Words</span></div>
              <div><strong>{metrics.chars}</strong><span>Characters (with spaces)</span></div>
              <div><strong>{metrics.charsNoSpaces}</strong><span>Characters (no spaces)</span></div>
              <div><strong>{metrics.paragraphs}</strong><span>Paragraphs</span></div>
              <div><strong>{readingMinutes} min</strong><span>Reading time</span></div>
            </div>
            <div className="modal-actions">
              <button className="btn primary" onClick={() => setWordCountOpen(false)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
