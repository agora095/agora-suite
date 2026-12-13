import React, { useEffect, useMemo, useRef, useState } from 'react'
import { EditorContent, useEditor } from '@tiptap/react'
import type { Editor, JSONContent } from '@tiptap/core'
import { Icon } from '../../../components/icons'
import type { DocData, DocSettings, OfficeFile, SaveState } from '../../../types'
import { download } from '../../../lib/storage'
import type { EngineHealth } from '../../../lib/engine'
import { fontGroups } from '../../../lib/fonts'
import { adapterGateway, type EngineAdapter } from '../../../core/gateway'
import { buildDocExtensions } from './editor/config'
import { collectHeadings, countNodes, replaceTextInDoc } from './editor/doc-json'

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

const DEFAULT_SETTINGS: DocSettings = {
  margins: 'normal',
  orientation: 'portrait',
  paper: 'a4',
  header: '',
  footer: '',
  showPageNumbers: true,
}

const MARGIN_PX: Record<DocSettings['margins'], number> = { narrow: 46, normal: 78, wide: 106 }
const MARGIN_PRINT: Record<DocSettings['margins'], string> = { narrow: '12mm', normal: '20mm', wide: '30mm' }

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

export function DocEditor({ file, saveState, engine, onChange, onBack, onRename, toast }: Props) {
  const data = file.data as DocData
  const settings = data.settings ?? DEFAULT_SETTINGS

  const settingsRef = useRef(settings)
  settingsRef.current = settings
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange

  const pageRef = useRef<HTMLDivElement>(null)
  const imageRef = useRef<HTMLInputElement>(null)
  const importRef = useRef<HTMLInputElement>(null)
  const colorRef = useRef<HTMLInputElement>(null)
  const highlightRef = useRef<HTMLInputElement>(null)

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
  const [setupDraft, setSetupDraft] = useState<DocSettings>(settings)
  const [templatesOpen, setTemplatesOpen] = useState(false)
  const [tableOpen, setTableOpen] = useState(false)
  const [tableRows, setTableRows] = useState(3)
  const [tableCols, setTableCols] = useState(3)
  const [tableHeader, setTableHeader] = useState(true)
  const [outlineOpen, setOutlineOpen] = useState(false)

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
    if (!editor) return { words: 0, chars: 0, pages: 1, headings: [] as ReturnType<typeof collectHeadings> }
    const text = editor.getText()
    const trimmed = text.trim()
    const json = editor.getJSON()
    return {
      words: trimmed ? trimmed.split(/\s+/).length : 0,
      chars: text.length,
      pages: 1 + countNodes(json, 'pageBreak'),
      headings: collectHeadings(json),
    }
  }, [editor, revision])

  const active = {
    bold: editor?.isActive('bold') ?? false,
    italic: editor?.isActive('italic') ?? false,
    underline: editor?.isActive('underline') ?? false,
    strikeThrough: editor?.isActive('strike') ?? false,
    superscript: editor?.isActive('superscript') ?? false,
    subscript: editor?.isActive('subscript') ?? false,
    insertUnorderedList: editor?.isActive('bulletList') ?? false,
    insertOrderedList: editor?.isActive('orderedList') ?? false,
    justifyLeft: editor?.isActive({ textAlign: 'left' }) ?? false,
    justifyCenter: editor?.isActive({ textAlign: 'center' }) ?? false,
    justifyRight: editor?.isActive({ textAlign: 'right' }) ?? false,
    justifyFull: editor?.isActive({ textAlign: 'justify' }) ?? false,
  }

  const blockValue = editor?.isActive('heading', { level: 1 })
    ? 'h1'
    : editor?.isActive('heading', { level: 2 })
      ? 'h2'
      : editor?.isActive('heading', { level: 3 })
        ? 'h3'
        : editor?.isActive('blockquote')
          ? 'blockquote'
          : 'p'

  const inTable = editor?.isActive('table') ?? false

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

  function applyBlockStyle(prop: 'lineHeight', value: string) {
    if (!editor) return
    void prop
    editor.chain().focus().setLineHeight(value).run()
  }

  function updateSettings(patch: Partial<DocSettings>) {
    const next = { ...settings, ...patch }
    settingsRef.current = next
    onChangeRef.current({
      content: editor?.getJSON() as unknown as Record<string, unknown> | undefined,
      html: editor?.getHTML(),
      settings: next,
    })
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

  function exportHTML() {
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(file.name)}</title><style>body{font-family:Georgia,serif;max-width:800px;margin:40px auto;line-height:1.7;color:#222}h1{font-size:32px}h2{font-size:24px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #ccc;padding:8px}</style></head><body>${currentHtml()}</body></html>`
    download(`${file.name}.html`, html, 'text/html')
  }

  function exportDoc() {
    const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><title>${escapeHtml(file.name)}</title><style>@page{size:${settings.paper === 'letter' ? 'Letter' : 'A4'} ${settings.orientation};margin:${MARGIN_PRINT[settings.margins]}}</style></head><body>${currentHtml()}</body></html>`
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
      const styled = `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(file.name)}</title>
<style>
  @page { size: ${settings.paper === 'letter' ? 'Letter' : 'A4'} ${settings.orientation}; margin: ${MARGIN_PRINT[settings.margins]}; }
  body { font-family: Georgia, 'Times New Roman', serif; font-size: 11pt; line-height: 1.6; color: #222; }
  h1 { font-size: 24pt; } h2 { font-size: 18pt; } h3 { font-size: 13pt; }
  table { border-collapse: collapse; width: 100%; } td, th { border: 1px solid #bbb; padding: 5pt; }
  blockquote { border-left: 2pt solid #7A1F1F; padding-left: 10pt; color: #555; }
  img { max-width: 100%; }
</style></head><body>${editor.getHTML()}</body></html>`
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

  // ---------------------------------------------------------------- render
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
          aria-label="Document title"
        />
        <span className={`save-pill ${saveState}`}>
          <span className="dot" />
          {saveState === 'saving' ? 'Saving…' : saveState === 'dirty' ? 'Unsaved changes' : 'Saved'}
        </span>
        <div className="spacer" style={{ flex: 1 }} />
        <button className="btn icon ghost" onClick={() => editor?.chain().focus().undo().run()} aria-label="Undo" title="Undo"><Icon name="undo" size={16} /></button>
        <button className="btn icon ghost" onClick={() => editor?.chain().focus().redo().run()} aria-label="Redo" title="Redo"><Icon name="redo" size={16} /></button>
        <button className="btn icon ghost" onClick={() => setFindOpen(true)} aria-label="Find and replace" title="Find & replace"><Icon name="replace" size={16} /></button>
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

      <div
        className="toolbar"
        role="toolbar"
        aria-label="Formatting"
        onMouseDown={(e) => {
          if ((e.target as HTMLElement).closest('button')) e.preventDefault()
        }}
      >
        <div className="toolgroup">
          <select
            className="select"
            value={blockValue}
            onChange={(e) => {
              const value = e.target.value
              if (value === 'p') editor?.chain().focus().setParagraph().run()
              else if (value === 'blockquote') editor?.chain().focus().toggleBlockquote().run()
              else editor?.chain().focus().toggleHeading({ level: Number(value[1]) as 1 | 2 | 3 }).run()
            }}
            aria-label="Paragraph style"
          >
            <option value="p">Body text</option>
            <option value="h1">Heading 1</option>
            <option value="h2">Heading 2</option>
            <option value="h3">Heading 3</option>
            <option value="blockquote">Quote</option>
          </select>
          <select
            className="select"
            defaultValue=""
            onChange={(e) => { if (e.target.value) editor?.chain().focus().setFontFamily(e.target.value).run() }}
            aria-label="Font family"
            title="Font pack"
          >
            <option value="" disabled>Font</option>
            {fontGroups().map((group) => (
              <optgroup key={group.group} label={group.group}>
                {group.fonts.map((font) => (
                  <option key={font.value} value={font.stack}>{font.label}</option>
                ))}
              </optgroup>
            ))}
          </select>
          <select
            className="select"
            defaultValue=""
            onChange={(e) => { if (e.target.value) editor?.chain().focus().setFontSize(e.target.value).run() }}
            aria-label="Font size"
          >
            <option value="" disabled>Size</option>
            <option value="12px">Small</option>
            <option value="14px">Compact</option>
            <option value="16px">Normal</option>
            <option value="18px">Large</option>
            <option value="24px">Larger</option>
            <option value="32px">Huge</option>
          </select>
        </div>

        <div className="toolgroup">
          <button className={`tool ${active.bold ? 'on' : ''}`} onClick={() => editor?.chain().focus().toggleBold().run()} aria-label="Bold" title="Bold"><Icon name="bold" size={15} /></button>
          <button className={`tool ${active.italic ? 'on' : ''}`} onClick={() => editor?.chain().focus().toggleItalic().run()} aria-label="Italic" title="Italic"><Icon name="italic" size={15} /></button>
          <button className={`tool ${active.underline ? 'on' : ''}`} onClick={() => editor?.chain().focus().toggleUnderline().run()} aria-label="Underline" title="Underline"><Icon name="underline" size={15} /></button>
          <button className={`tool ${active.strikeThrough ? 'on' : ''}`} onClick={() => editor?.chain().focus().toggleStrike().run()} aria-label="Strikethrough" title="Strikethrough"><Icon name="strike" size={15} /></button>
          <button className="tool" onClick={() => colorRef.current?.click()} aria-label="Text colour" title="Text colour"><Icon name="palette" size={15} /></button>
          <input ref={colorRef} type="color" defaultValue="#1E1B16" style={{ width: 0, height: 0, opacity: 0, position: 'absolute' }} onChange={(e) => editor?.chain().focus().setColor(e.target.value).run()} />
          <button className="tool" onClick={() => highlightRef.current?.click()} aria-label="Highlight colour" title="Highlight"><Icon name="highlight" size={15} /></button>
          <input ref={highlightRef} type="color" defaultValue="#f6e6a8" style={{ width: 0, height: 0, opacity: 0, position: 'absolute' }} onChange={(e) => editor?.chain().focus().setHighlight({ color: e.target.value }).run()} />
          <button className={`tool ${active.superscript ? 'on' : ''}`} onClick={() => editor?.chain().focus().toggleSuperscript().run()} aria-label="Superscript" title="Superscript"><Icon name="superscript" size={15} /></button>
          <button className={`tool ${active.subscript ? 'on' : ''}`} onClick={() => editor?.chain().focus().toggleSubscript().run()} aria-label="Subscript" title="Subscript"><Icon name="subscript" size={15} /></button>
        </div>

        <div className="toolgroup">
          <button className={`tool ${active.insertUnorderedList ? 'on' : ''}`} onClick={() => editor?.chain().focus().toggleBulletList().run()} aria-label="Bulleted list" title="Bulleted list"><Icon name="ul" size={15} /></button>
          <button className={`tool ${active.insertOrderedList ? 'on' : ''}`} onClick={() => editor?.chain().focus().toggleOrderedList().run()} aria-label="Numbered list" title="Numbered list"><Icon name="ol" size={15} /></button>
          <button className="tool" onClick={() => editor?.chain().focus().liftListItem('listItem').run()} aria-label="Decrease indent" title="Decrease indent"><Icon name="outdent" size={15} /></button>
          <button className="tool" onClick={() => editor?.chain().focus().sinkListItem('listItem').run()} aria-label="Increase indent" title="Increase indent"><Icon name="indent" size={15} /></button>
        </div>

        <div className="toolgroup">
          <button className={`tool ${active.justifyLeft ? 'on' : ''}`} onClick={() => editor?.chain().focus().setTextAlign('left').run()} aria-label="Align left" title="Align left"><Icon name="alignLeft" size={15} /></button>
          <button className={`tool ${active.justifyCenter ? 'on' : ''}`} onClick={() => editor?.chain().focus().setTextAlign('center').run()} aria-label="Align centre" title="Align centre"><Icon name="alignCenter" size={15} /></button>
          <button className={`tool ${active.justifyRight ? 'on' : ''}`} onClick={() => editor?.chain().focus().setTextAlign('right').run()} aria-label="Align right" title="Align right"><Icon name="alignRight" size={15} /></button>
          <button className={`tool ${active.justifyFull ? 'on' : ''}`} onClick={() => editor?.chain().focus().setTextAlign('justify').run()} aria-label="Justify" title="Justify"><Icon name="justify" size={15} /></button>
          <select
            className="select"
            defaultValue=""
            onChange={(e) => { if (e.target.value) applyBlockStyle('lineHeight', e.target.value) }}
            aria-label="Line spacing"
            title="Line spacing"
          >
            <option value="" disabled>Line spacing</option>
            <option value="1">1.0</option>
            <option value="1.15">1.15</option>
            <option value="1.5">1.5</option>
            <option value="2">2.0</option>
            <option value="2.5">2.5</option>
          </select>
        </div>

        <div className="toolgroup">
          <button className="tool" onClick={() => setTableOpen(true)} aria-label="Insert table" title="Insert table"><Icon name="table" size={15} /></button>
          <button className="tool" onClick={() => imageRef.current?.click()} aria-label="Insert image" title="Insert image"><Icon name="image" size={15} /></button>
          <button className="tool" onClick={insertLink} aria-label="Insert link" title="Insert link"><Icon name="link" size={15} /></button>
          <button className="tool" onClick={insertPageBreak} aria-label="Insert page break" title="Page break (Ctrl+Enter)"><Icon name="pageBreak" size={15} /></button>
          <input ref={imageRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={(e) => { insertImage(e.target.files); e.target.value = '' }} />
        </div>

        {inTable && (
          <div className="toolgroup" style={{ background: 'var(--accent-soft)', borderRadius: 7, padding: '0 6px' }}>
            <span style={{ fontSize: 11, color: 'var(--accent)', fontWeight: 600, padding: '0 3px' }}>Table</span>
            <button className="tool" onClick={() => editor?.chain().focus().addRowAfter().run()} aria-label="Add row below" title="Add row below"><Icon name="rowAdd" size={15} /></button>
            <button className="tool" onClick={() => editor?.chain().focus().addColumnAfter().run()} aria-label="Add column right" title="Add column right"><Icon name="colAdd" size={15} /></button>
            <button className="tool" onClick={() => editor?.chain().focus().mergeCells().run()} aria-label="Merge cells" title="Merge selected cells"><Icon name="merge" size={15} /></button>
            <button className="tool" onClick={() => editor?.chain().focus().deleteRow().run()} aria-label="Delete row" title="Delete row"><Icon name="trash" size={14} /></button>
            <button className="tool" onClick={() => editor?.chain().focus().deleteColumn().run()} aria-label="Delete column" title="Delete column">−<Icon name="colAdd" size={12} /></button>
          </div>
        )}

        <div className="toolgroup" style={{ marginLeft: 'auto', borderRight: 0 }}>
          <button className={`tool ${outlineOpen ? 'on' : ''}`} onClick={() => setOutlineOpen((v) => !v)} aria-label="Document outline" title="Outline"><Icon name="outline" size={15} /></button>
          <button className="tool" onClick={() => setTemplatesOpen(true)} aria-label="Templates" title="Templates"><Icon name="template" size={15} /></button>
          <button className="tool" onClick={() => { setSetupDraft(settings); setSetupOpen(true) }} aria-label="Page setup" title="Page setup"><Icon name="headerFooter" size={15} /></button>
          <select className="select" value={zoom} onChange={(e) => setZoom(Number(e.target.value))} aria-label="Zoom">
            <option value={80}>80%</option>
            <option value={90}>90%</option>
            <option value={100}>100%</option>
            <option value={110}>110%</option>
            <option value={125}>125%</option>
          </select>
        </div>
      </div>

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
          <div style={{ transform: `scale(${zoom / 100})`, transformOrigin: 'top center', transition: 'transform 0.15s ease' }}>
            <div className="page-sheet" style={{ maxWidth: pageWidth }}>
              {settings.header.trim() !== '' && (
                <div className="doc-header" style={{ padding: `22px ${pad}px 0` }}>{settings.header}</div>
              )}
              <div
                className="page"
                ref={pageRef}
                style={{ padding: `${pad}px ${pad}px`, minHeight: pageMinHeight }}
              >
                <EditorContent editor={editor} />
              </div>
              <div className="doc-footer" style={{ padding: `0 ${pad}px 22px` }}>
                <span>{settings.footer}</span>
                {settings.showPageNumbers && <span>Page 1 of {metrics.pages}</span>}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="doc-statusbar">
        <span>{wordLabel}</span>
        <span>{metrics.chars} characters</span>
        <span>{metrics.pages} {metrics.pages === 1 ? 'page' : 'pages'}</span>
        <span className="hide-sm">{settings.paper.toUpperCase()} · {settings.orientation} · {settings.margins} margins</span>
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
    </div>
  )
}
