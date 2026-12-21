import React, { useEffect, useRef, useState } from 'react'
import { Icon } from '../../../components/icons'
import type {
  OfficeFile, SaveState, Slide, SlideElement, SlideShape, SlidesData, SlideTransition, Theme,
} from '../../../types'
import { download, uid } from '../../../lib/storage'
import { fontGroups, fontStack } from '../../../lib/fonts'
import type { EngineHealth } from '../../../lib/engine'
import { adapterGateway, type EngineAdapter } from '../../../core/gateway'

const engineService = adapterGateway.require<EngineAdapter>('engine')

interface Props {
  file: OfficeFile
  saveState: SaveState
  engine: EngineHealth | null
  onChange: (data: SlidesData) => void
  onBack: () => void
  onRename: (name: string) => void
  toast: (message: string) => void
}

const THEMES: Record<Theme, { label: string; bg: string; color: string; accent: string }> = {
  paper: { label: 'Paper', bg: '#F7F5F0', color: '#1E1B16', accent: '#7A1F1F' },
  ink: { label: 'Ink', bg: '#1E1B16', color: '#F7F5F0', accent: '#C8A24A' },
  bordeaux: { label: 'Bordeaux', bg: '#7A1F1F', color: '#FBF1EC', accent: '#E4C07A' },
  midnight: { label: 'Midnight', bg: '#12263A', color: '#E8EEF4', accent: '#7FB2D9' },
  gold: { label: 'Gold', bg: '#F6EFDF', color: '#3B2F1B', accent: '#9A6E22' },
}

const LAYOUTS: { value: Slide['layout']; label: string }[] = [
  { value: 'title', label: 'Title slide' },
  { value: 'title-content', label: 'Title and content' },
  { value: 'section', label: 'Section header' },
  { value: 'blank', label: 'Blank' },
]

const TRANSITIONS: { value: SlideTransition; label: string }[] = [
  { value: 'none', label: 'No transition' },
  { value: 'fade', label: 'Fade' },
  { value: 'slide', label: 'Slide' },
  { value: 'zoom', label: 'Zoom' },
]

const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n))

function elementStyle(el: SlideElement): React.CSSProperties {
  return {
    left: `${el.x}%`,
    top: `${el.y}%`,
    width: `${el.w}%`,
    height: `${el.h}%`,
  }
}

function elementBoxStyle(el: SlideElement): React.CSSProperties {
  return {
    ...elementStyle(el),
    opacity: el.opacity ?? 1,
    transform: el.rotation ? `rotate(${el.rotation}deg)` : undefined,
    borderRadius: el.radius ? `${el.radius}px` : undefined,
    border: el.borderWidth ? `${el.borderWidth}px solid ${el.borderColor ?? '#1E1B16'}` : undefined,
  }
}

function StaticElement({ el }: { el: SlideElement }) {
  if (el.type === 'image') {
    return (
      <div className="slide-el image" style={elementBoxStyle(el)}>
        <img src={el.src} alt="" />
      </div>
    )
  }
  if (el.type === 'shape') {
    return (
      <div
        className={`slide-el shape ${el.shape ?? 'rect'} ${el.shape === 'line' ? 'line' : ''}`}
        style={{
          ...elementBoxStyle(el),
          background: el.shape === 'line' ? undefined : (el.fill ?? '#7A1F1F'),
        }}
      >
        {el.shape === 'line' && <span className="line-fill" style={{ background: el.fill ?? '#7A1F1F' }} />}
      </div>
    )
  }
  return (
    <div
      className="slide-el text"
      style={{
        ...elementBoxStyle(el),
        color: el.color,
        fontSize: el.fontSize ? `${el.fontSize}px` : 16,
        fontFamily: fontStack(el.fontFamily),
        fontWeight: el.bold ? 600 : 400,
        fontStyle: el.italic ? 'italic' : 'normal',
        textAlign: el.align ?? 'left',
      }}
    >
      {el.text}
    </div>
  )
}

function StaticSlide({ slide, accent, className = 'present-slide' }: { slide: Slide; accent: string; className?: string }) {
  const align = slide.align ?? 'left'
  return (
    <div className={className} style={{ background: slide.bg, color: slide.color, position: 'relative' }}>
      {slide.bgImage && <img className="slide-bg-image" src={slide.bgImage} alt="" />}
      <div className="slide-face-content">
        {slide.layout !== 'blank' && (
          <h1 style={{
            textAlign: align,
            fontSize: slide.titleSize ? `${slide.titleSize}px` : undefined,
            fontFamily: fontStack(slide.fontFamily),
          }}>
            {slide.title}
          </h1>
        )}
        {(slide.layout === 'title-content' || slide.layout === 'section') && (
          <div className="rule" style={{ background: accent, margin: slide.layout === 'section' ? '26px auto' : '26px 0' }} />
        )}
        {slide.body && slide.layout !== 'blank' && (
          <p style={{
            textAlign: align,
            fontSize: slide.bodySize ? `${slide.bodySize}px` : undefined,
            fontFamily: fontStack(slide.fontFamily),
          }}>{slide.body}</p>
        )}
        {(slide.elements ?? []).map((el) => <StaticElement key={el.id} el={el} />)}
      </div>
    </div>
  )
}

export function SlidesEditor({ file, saveState, engine, onChange, onBack, onRename, toast }: Props) {
  const data = file.data as SlidesData
  const [current, setCurrent] = useState(0)
  const [titleDraft, setTitleDraft] = useState(file.name)
  const [presenting, setPresenting] = useState(false)
  const [presentIndex, setPresentIndex] = useState(0)
  const [presentNotes, setPresentNotes] = useState(false)
  const [dragIndex, setDragIndex] = useState<number | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [notesOpen, setNotesOpen] = useState(false)
  const [sorter, setSorter] = useState(false)
  const [inspectorOpen, setInspectorOpen] = useState(() => (typeof window === 'undefined' ? true : window.innerWidth > 1100))
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const canvasRef = useRef<HTMLDivElement>(null)
  const imageInput = useRef<HTMLInputElement>(null)
  const bgImageInput = useRef<HTMLInputElement>(null)
  const importRef = useRef<HTMLInputElement>(null)
  const [importing, setImporting] = useState(false)
  const [exporting, setExporting] = useState(false)

  const slides = data.slides
  const slide = slides[Math.min(current, slides.length - 1)]
  const theme = THEMES[data.theme] ?? THEMES.paper
  const elements = slide?.elements ?? []
  const selected = elements.find((e) => e.id === selectedId) ?? null

  useEffect(() => { setTitleDraft(file.name) }, [file.name])

  useEffect(() => {
    if (!presenting) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPresenting(false)
      if (e.key === 'ArrowRight' || e.key === ' ') setPresentIndex((i) => Math.min(slides.length - 1, i + 1))
      if (e.key === 'ArrowLeft') setPresentIndex((i) => Math.max(0, i - 1))
      if (e.key.toLowerCase() === 'n') setPresentNotes((v) => !v)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [presenting, slides.length])

  useEffect(() => {
    setSelectedId(null)
    setEditingId(null)
  }, [current])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (presenting) return
      const target = e.target as HTMLElement
      if (target && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))) return
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedId) {
        e.preventDefault()
        removeElement(selectedId)
      }
      if (e.key === 'Escape') { setSelectedId(null); setEditingId(null) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [selectedId, presenting])

  function commit(nextSlides: Slide[], nextTheme = data.theme) {
    onChange({ slides: nextSlides, theme: nextTheme })
  }

  function updateSlide(patch: Partial<Slide>) {
    commit(slides.map((s, i) => (i === current ? { ...s, ...patch } : s)))
  }

  function updateElements(next: SlideElement[]) {
    updateSlide({ elements: next })
  }

  function updateElement(id: string, patch: Partial<SlideElement>) {
    updateElements(elements.map((el) => (el.id === id ? { ...el, ...patch } : el)))
  }

  function removeElement(id: string) {
    updateElements(elements.filter((el) => el.id !== id))
    if (selectedId === id) setSelectedId(null)
    if (editingId === id) setEditingId(null)
    toast('Element deleted')
  }

  function addElement(partial: Omit<SlideElement, 'id'>) {
    const el: SlideElement = { id: uid(), ...partial }
    updateElements([...elements, el])
    setSelectedId(el.id)
    setEditingId(null)
  }

  function addTextBox() {
    addElement({
      type: 'text', x: 18, y: 38, w: 64, h: 18,
      text: 'Double-click to edit this text',
      color: slide.color, fontSize: 20, align: 'left',
    })
    toast('Text box added')
  }

  function addShape(shape: SlideShape) {
    const labels: Record<SlideShape, string> = {
      rect: 'Rectangle', roundRect: 'Rounded box', ellipse: 'Ellipse',
      line: 'Line', triangle: 'Triangle', arrow: 'Arrow', star: 'Star',
    }
    addElement({
      type: 'shape', shape,
      x: shape === 'line' ? 20 : 34, y: shape === 'line' ? 52 : 30,
      w: shape === 'line' ? 52 : 26, h: shape === 'line' ? 1.2 : 28,
      fill: theme.accent,
      radius: shape === 'roundRect' ? 18 : undefined,
    })
    toast(`${labels[shape]} added`)
  }

  function addImage(files: FileList | null) {
    const f = files?.[0]
    if (!f) return
    if (!f.type.startsWith('image/')) { toast('Choose an image file'); return }
    if (f.size > 3 * 1024 * 1024) { toast('Image is too large for local storage (max 3 MB)'); return }
    const reader = new FileReader()
    reader.onload = () => {
      addElement({
        type: 'image', x: 28, y: 24, w: 44, h: 40, src: String(reader.result),
      })
      toast('Image added')
    }
    reader.readAsDataURL(f)
  }

  function beginDrag(e: React.PointerEvent, el: SlideElement) {
    if (editingId === el.id) return
    e.stopPropagation()
    setSelectedId(el.id)
    const canvas = canvasRef.current
    if (!canvas) return
    const bounds = canvas.getBoundingClientRect()
    const startX = e.clientX
    const startY = e.clientY
    const originX = el.x
    const originY = el.y
    function move(ev: PointerEvent) {
      const dx = ((ev.clientX - startX) / bounds.width) * 100
      const dy = ((ev.clientY - startY) / bounds.height) * 100
      updateElement(el.id, {
        x: clamp(originX + dx, 0, 100 - el.w),
        y: clamp(originY + dy, 0, 100 - el.h),
      })
    }
    function up() {
      window.removeEventListener('pointermove', move)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up, { once: true })
  }

  function beginResize(e: React.PointerEvent, el: SlideElement) {
    e.stopPropagation()
    setSelectedId(el.id)
    const canvas = canvasRef.current
    if (!canvas) return
    const bounds = canvas.getBoundingClientRect()
    const startX = e.clientX
    const startY = e.clientY
    const originW = el.w
    const originH = el.h
    function move(ev: PointerEvent) {
      const dw = ((ev.clientX - startX) / bounds.width) * 100
      const dh = ((ev.clientY - startY) / bounds.height) * 100
      updateElement(el.id, {
        w: clamp(originW + dw, 5, 100 - el.x),
        h: clamp(originH + dh, 3, 100 - el.y),
      })
    }
    function up() {
      window.removeEventListener('pointermove', move)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up, { once: true })
  }

  function bringForward(id: string) {
    const el = elements.find((e) => e.id === id)
    if (!el) return
    updateElements([...elements.filter((e) => e.id !== id), el])
  }

  function sendBackward(id: string) {
    const index = elements.findIndex((e) => e.id === id)
    if (index <= 0) return
    const next = [...elements]
    const [el] = next.splice(index, 1)
    next.unshift(el)
    updateElements(next)
  }

  function duplicateElement(id: string) {
    const source = elements.find((e) => e.id === id)
    if (!source) return
    const copy: SlideElement = {
      ...source,
      id: uid(),
      x: Math.min(92, source.x + 3),
      y: Math.min(90, source.y + 3),
    }
    updateElements([...elements, copy])
    setSelectedId(copy.id)
    toast('Element duplicated')
  }

  function applyFontToAll(family: string) {
    commit(slides.map((s) => ({ ...s, fontFamily: family })))
    toast('Font applied to all slides')
  }

  function setBackgroundImage(files: FileList | null) {
    const file = files?.[0]
    if (!file) return
    if (!file.type.startsWith('image/')) { toast('Choose an image file'); return }
    if (file.size > 3 * 1024 * 1024) { toast('Background image is too large (max 3 MB)'); return }
    const reader = new FileReader()
    reader.onload = () => { updateSlide({ bgImage: String(reader.result) }); toast('Background image applied') }
    reader.readAsDataURL(file)
  }

  function addSlide() {
    const t = THEMES[data.theme]
    const s: Slide = {
      id: uid(), title: 'New slide', body: 'Click to add text',
      layout: 'title-content', bg: t.bg, color: t.color,
      elements: [], notes: '', transition: 'none', align: 'left',
    }
    commit([...slides.slice(0, current + 1), s, ...slides.slice(current + 1)])
    setCurrent(current + 1)
  }

  function duplicateSlide(index: number) {
    const source = slides[index]
    const copy: Slide = {
      ...JSON.parse(JSON.stringify(source)),
      id: uid(),
    }
    copy.elements = (source.elements ?? []).map((el) => ({ ...el, id: uid() }))
    const next = [...slides]
    next.splice(index + 1, 0, copy)
    commit(next)
    setCurrent(index + 1)
    toast('Slide duplicated')
  }

  function deleteSlide(index: number) {
    if (slides.length === 1) { toast('A presentation needs at least one slide'); return }
    const next = slides.filter((_, i) => i !== index)
    commit(next)
    setCurrent(Math.min(index, next.length - 1))
  }

  function moveSlide(index: number, dir: -1 | 1) {
    const target = index + dir
    if (target < 0 || target >= slides.length) return
    const next = [...slides]
    const [item] = next.splice(index, 1)
    next.splice(target, 0, item)
    commit(next)
    setCurrent(target)
  }

  function applyTheme(key: Theme) {
    const t = THEMES[key]
    const next = slides.map((s) => ({ ...s, bg: t.bg, color: t.color }))
    commit(next, key)
    toast(`${t.label} theme applied`)
  }

  function startPresent() {
    setPresentIndex(current)
    setPresentNotes(false)
    setPresenting(true)
  }

  function exportJSON() {
    download(`${file.name}.slides.json`, JSON.stringify(data, null, 2), 'application/json')
    toast('Presentation data exported')
  }

  async function exportPptx() {
    if (!engine) { toast('PPTX export needs the Agora Office Engine service on port 8100'); return }
    setExporting(true)
    try {
      toast('Building editable PPTX…')
      const blob = await engineService.exportPresentation(data, file.name)
      engineService.download(`${file.name}.pptx`, blob)
      toast('PPTX exported (text, shapes, images and notes)')
    } catch (error) {
      toast(error instanceof Error ? error.message : 'PPTX export failed')
    } finally {
      setExporting(false)
    }
  }

  async function importDeck(files: FileList | null) {
    const selected = files?.[0]
    if (!selected) return
    const lower = selected.name.toLowerCase()
    setImporting(true)
    try {
      if (lower.endsWith('.pptx')) {
        if (!engine) { toast('PPTX import needs the Agora Office Engine service on port 8100'); return }
        const deck = await engineService.importPresentation(selected)
        commit(deck.slides, deck.theme ?? 'paper')
        setCurrent(0)
        setSelectedId(null)
        toast(`Imported ${deck.slides.length} slides from PPTX`)
        return
      }
      if (lower.endsWith('.odp')) {
        if (!engine?.engine.available) { toast('ODP import needs the OpenOffice engine'); return }
        if (!engine.capabilities.convert.includes('pptx')) {
          toast('This engine cannot convert ODP to PPTX. Use LibreOffice for editable ODP import.')
          return
        }
        toast('Converting ODP with ' + engine.engine.name + '…')
        const blob = await engineService.convert(selected, 'pptx')
        const converted = new File([blob], selected.name.replace(/\.odp$/i, '.pptx'), {
          type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        })
        const deck = await engineService.importPresentation(converted)
        commit(deck.slides, deck.theme ?? 'paper')
        setCurrent(0)
        setSelectedId(null)
        toast(`Imported ${deck.slides.length} slides from ODP`)
        return
      }
      toast('Choose a .pptx or .odp file')
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Presentation import failed')
    } finally {
      setImporting(false)
    }
  }

  const presentSlide = slides[Math.min(presentIndex, slides.length - 1)]
  const align = slide.align ?? 'left'
  const transition = slide.transition ?? 'none'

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
          aria-label="Presentation title"
        />
        <span className={`save-pill ${saveState}`}>
          <span className="dot" />
          {saveState === 'saving' ? 'Saving…' : saveState === 'dirty' ? 'Unsaved changes' : 'Saved'}
        </span>
        <div style={{ flex: 1 }} />
        <div className="topbar-actions">
        <button className="btn ghost" onClick={() => importRef.current?.click()} disabled={importing}>
          <Icon name="upload" size={15} /> <span className="hide-sm">{importing ? 'Importing…' : 'Import'}</span>
        </button>
        <input
          ref={importRef}
          type="file"
          accept=".pptx,.odp"
          style={{ display: 'none' }}
          onChange={(e) => { void importDeck(e.target.files); e.target.value = '' }}
        />
        <button className={`btn ghost ${sorter ? 'outline' : ''}`} onClick={() => setSorter((v) => !v)}>
          <Icon name="grid" size={15} /> <span className="hide-sm">Sorter</span>
        </button>
        {engine && (
          <button className="btn ghost" onClick={() => void exportPptx()} disabled={exporting}>
            <Icon name="slides" size={15} /> <span className="hide-sm">{exporting ? 'Exporting…' : 'PPTX'}</span>
          </button>
        )}
        <button className="btn ghost" onClick={exportJSON}><Icon name="download" size={15} /> <span className="hide-sm">JSON</span></button>
        <button className="btn outline" onClick={() => window.print()}><Icon name="print" size={15} /> PDF</button>
        </div>
        <button className="btn primary topbar-present" onClick={startPresent}><Icon name="play" size={15} /> Present</button>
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
          <div className="mobile-menu" role="menu" aria-label="Presentation actions">
            <button role="menuitem" onClick={() => { setMobileMenuOpen(false); importRef.current?.click() }}><Icon name="upload" size={16} /> Import file</button>
            <button role="menuitem" onClick={() => { setMobileMenuOpen(false); setSorter((v) => !v) }}><Icon name="grid" size={16} /> {sorter ? 'Back to canvas' : 'Slide sorter'}</button>
            {engine && <button role="menuitem" onClick={() => { setMobileMenuOpen(false); void exportPptx() }}><Icon name="slides" size={16} /> Export PPTX</button>}
            <button role="menuitem" onClick={() => { setMobileMenuOpen(false); exportJSON() }}><Icon name="download" size={16} /> Export JSON</button>
            <div className="sep" />
            <button role="menuitem" onClick={() => { setMobileMenuOpen(false); window.print() }}><Icon name="print" size={16} /> Print / PDF</button>
            <button role="menuitem" onClick={() => { setMobileMenuOpen(false); setInspectorOpen(true) }}><Icon name="palette" size={16} /> Design panel</button>
          </div>
        </>
      )}

      <div className="toolbar">
        <div className="toolgroup">
          <select className="select" value={slide.layout} onChange={(e) => updateSlide({ layout: e.target.value as Slide['layout'] })} aria-label="Slide layout">
            {LAYOUTS.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
          </select>
          <select className="select" value={data.theme} onChange={(e) => applyTheme(e.target.value as Theme)} aria-label="Theme">
            {Object.entries(THEMES).map(([key, t]) => <option key={key} value={key}>{t.label}</option>)}
          </select>
        </div>

        <div className="toolgroup">
          <select
            className="select"
            value={slide.fontFamily ?? 'Inter'}
            onChange={(e) => updateSlide({ fontFamily: e.target.value })}
            aria-label="Slide font"
            title="Font pack"
          >
            {fontGroups().map((group) => (
              <optgroup key={group.group} label={group.group}>
                {group.fonts.map((font) => (
                  <option key={font.value} value={font.value}>{font.label}</option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>

        <div className="toolgroup">
          <span style={{ fontSize: 11.5, color: 'var(--muted)' }}>Bg</span>
          <input type="color" value={slide.bg} onChange={(e) => updateSlide({ bg: e.target.value })} aria-label="Slide background colour" className="tool-color" />
          <span style={{ fontSize: 11.5, color: 'var(--muted)' }}>Text</span>
          <input type="color" value={slide.color} onChange={(e) => updateSlide({ color: e.target.value })} aria-label="Slide text colour" className="tool-color" />
          <select className="select" value={align} onChange={(e) => updateSlide({ align: e.target.value as 'left' | 'center' })} aria-label="Text alignment">
            <option value="left">Left</option>
            <option value="center">Centre</option>
          </select>
          <select className="select" value={slide.titleSize ?? 0} onChange={(e) => updateSlide({ titleSize: Number(e.target.value) || undefined })} aria-label="Title size">
            <option value={0}>Auto title</option>
            <option value={28}>Title 28</option>
            <option value={36}>Title 36</option>
            <option value={44}>Title 44</option>
            <option value={52}>Title 52</option>
          </select>
          <select className="select" value={slide.bodySize ?? 0} onChange={(e) => updateSlide({ bodySize: Number(e.target.value) || undefined })} aria-label="Body size">
            <option value={0}>Auto body</option>
            <option value={14}>Body 14</option>
            <option value={18}>Body 18</option>
            <option value={22}>Body 22</option>
            <option value={26}>Body 26</option>
          </select>
        </div>

        <div className="toolgroup">
          <button className="tool" onClick={addTextBox} title="Add text box"><Icon name="type" size={15} /> Text</button>
          <button className="tool" onClick={() => addShape('rect')} title="Add rectangle"><span className="shape-swatch rect" /> Box</button>
          <button className="tool" onClick={() => addShape('ellipse')} title="Add ellipse"><span className="shape-swatch ellipse" /> Oval</button>
          <button className="tool" onClick={() => addShape('line')} title="Add line"><span className="shape-swatch line" /> Line</button>
          <select
            className="select"
            defaultValue=""
            onChange={(e) => {
              if (e.target.value) addShape(e.target.value as SlideShape)
              e.target.value = ''
            }}
            aria-label="More shapes"
            title="More shapes"
          >
            <option value="" disabled>Shapes…</option>
            <option value="roundRect">Rounded box</option>
            <option value="triangle">Triangle</option>
            <option value="arrow">Arrow</option>
            <option value="star">Star</option>
          </select>
          <button className="tool" onClick={() => imageInput.current?.click()} title="Add image"><Icon name="image" size={15} /> Image</button>
          <input ref={imageInput} type="file" accept="image/*" style={{ display: 'none' }} onChange={(e) => { addImage(e.target.files); e.target.value = '' }} />
        </div>

        <div className="toolgroup">
          <select className="select" value={transition} onChange={(e) => updateSlide({ transition: e.target.value as SlideTransition })} aria-label="Slide transition">
            {TRANSITIONS.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select>
          <button className={`tool ${notesOpen ? 'on' : ''}`} onClick={() => setNotesOpen((v) => !v)} title="Speaker notes"><Icon name="pencil" size={15} /> Notes</button>
        </div>

        {selected && (
          <div className="toolgroup" style={{ background: 'var(--accent-soft)', borderRadius: 7, padding: '0 6px' }}>
            <span style={{ fontSize: 11, color: 'var(--accent)', fontWeight: 600 }}>Element</span>
            {selected.type === 'shape' && (
              <input type="color" value={selected.fill ?? theme.accent} onChange={(e) => updateElement(selected.id, { fill: e.target.value })} aria-label="Shape colour" className="tool-color" />
            )}
            <button className="tool" onClick={() => updateElement(selected.id, { bold: !selected.bold })} title="Bold element text" aria-label="Bold element text"><Icon name="bold" size={14} /></button>
            <select className="select" value={selected.fontSize ?? 16} onChange={(e) => updateElement(selected.id, { fontSize: Number(e.target.value) })} aria-label="Element font size">
              <option value={12}>12</option><option value={16}>16</option><option value={20}>20</option><option value={28}>28</option><option value={36}>36</option>
            </select>
            <button className="tool" onClick={() => bringForward(selected.id)} title="Bring to front">Front</button>
            <button className="tool" onClick={() => removeElement(selected.id)} aria-label="Delete element" title="Delete element"><Icon name="trash" size={14} /></button>
          </div>
        )}

        <div className="toolgroup" style={{ marginLeft: 'auto', borderRight: 0 }}>
          <button className={`tool ${inspectorOpen ? 'on' : ''}`} onClick={() => setInspectorOpen((v) => !v)} title="Design panel"><Icon name="palette" size={15} /> Design</button>
          <button className="tool" onClick={() => moveSlide(current, -1)} disabled={current === 0} title="Move slide left"><Icon name="left" size={14} /></button>
          <button className="tool" onClick={() => moveSlide(current, 1)} disabled={current >= slides.length - 1} title="Move slide right"><Icon name="right" size={14} /></button>
          <button className="tool" onClick={() => duplicateSlide(current)} title="Duplicate slide"><Icon name="copy" size={14} /> Duplicate</button>
        </div>
      </div>

      <div className="slides-body">
        <aside className="slide-rail" aria-label="Slides">
          {slides.map((s, i) => (
            <div
              key={s.id}
              className={`slide-thumb ${i === current ? 'active' : ''}`}
              style={{ background: s.bg, color: s.color }}
              onClick={() => setCurrent(i)}
              draggable
              onDragStart={() => setDragIndex(i)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (dragIndex === null || dragIndex === i) return
                const next = [...slides]
                const [moved] = next.splice(dragIndex, 1)
                next.splice(i, 0, moved)
                commit(next)
                setCurrent(i)
                setDragIndex(null)
                toast('Slide reordered')
              }}
            >
              <p className="t">{s.title || 'Untitled'}</p>
              <p className="b">{s.body}</p>
              <span className="idx">{i + 1}</span>
              <div className="slide-thumb-actions" onClick={(e) => e.stopPropagation()}>
                <button onClick={() => duplicateSlide(i)} aria-label="Duplicate slide" title="Duplicate"><Icon name="copy" size={11} /></button>
                <button onClick={() => deleteSlide(i)} aria-label="Delete slide" title="Delete"><Icon name="trash" size={11} /></button>
              </div>
            </div>
          ))}
          <button className="add-slide" onClick={addSlide}><Icon name="plus" size={13} /> Add slide</button>
        </aside>

        {sorter ? (
          <div className="slide-sorter">
            {slides.map((s, i) => (
              <div
                key={s.id}
                className={`sorter-card ${i === current ? 'active' : ''}`}
                onClick={() => { setCurrent(i); setSorter(false) }}
              >
                <div className="sorter-face" style={{ background: s.bg, color: s.color }}>
                  <strong style={{ textAlign: s.align ?? 'left' }}>{s.title}</strong>
                  <span style={{ textAlign: s.align ?? 'left' }}>{s.body}</span>
                </div>
                <div className="sorter-meta">
                  <span>{i + 1}</span>
                  <button className="btn sm ghost" onClick={(e) => { e.stopPropagation(); duplicateSlide(i) }} aria-label="Duplicate slide"><Icon name="copy" size={12} /></button>
                  <button className="btn sm ghost" onClick={(e) => { e.stopPropagation(); deleteSlide(i) }} aria-label="Delete slide"><Icon name="trash" size={12} /></button>
                </div>
              </div>
            ))}
            <button className="sorter-add" onClick={addSlide}><Icon name="plus" size={16} /> New slide</button>
          </div>
        ) : (
          <div className="slide-stage">
            {slide && (
              <div
                key={slide.id}
                ref={canvasRef}
                className={`slide-canvas ${slide.layout === 'title' || slide.layout === 'section' ? 'title-layout' : ''}`}
                style={{ background: slide.bg, color: slide.color }}
                onClick={() => { setSelectedId(null); setEditingId(null) }}
              >
                {slide.bgImage && <img className="slide-bg-image" src={slide.bgImage} alt="" draggable={false} />}
                {slide.layout !== 'blank' && (
                  <h1
                    className="s-title"
                    contentEditable
                    suppressContentEditableWarning
                    onBlur={(e) => updateSlide({ title: e.currentTarget.innerText })}
                    dangerouslySetInnerHTML={{ __html: slide.title }}
                    aria-label="Slide title"
                    style={{
                      textAlign: align,
                      fontSize: slide.titleSize ? `${slide.titleSize}px` : undefined,
                      fontFamily: fontStack(slide.fontFamily),
                    }}
                  />
                )}
                {(slide.layout === 'title-content' || slide.layout === 'section') && (
                  <div className="rule" style={{ background: theme.accent, margin: slide.layout === 'section' ? '20px auto' : '20px 0' }} />
                )}
                {slide.body && slide.layout !== 'blank' && (
                  <p
                    className="s-body"
                    contentEditable
                    suppressContentEditableWarning
                    onBlur={(e) => updateSlide({ body: e.currentTarget.innerText })}
                    dangerouslySetInnerHTML={{ __html: slide.body }}
                    aria-label="Slide body"
                    style={{
                      textAlign: align,
                      fontSize: slide.bodySize ? `${slide.bodySize}px` : undefined,
                      fontFamily: fontStack(slide.fontFamily),
                    }}
                  />
                )}

                {elements.map((el) => (
                  <div
                    key={el.id}
                    className={`slide-el ${el.type} ${el.shape ?? ''} ${selectedId === el.id ? 'selected' : ''}`}
                    style={{
                      ...elementStyle(el),
                      color: el.color,
                      background: el.type === 'shape' && el.shape !== 'line' ? el.fill : undefined,
                      opacity: el.opacity ?? 1,
                      transform: el.rotation ? `rotate(${el.rotation}deg)` : undefined,
                      borderRadius: el.radius ? `${el.radius}px` : undefined,
                      border: el.borderWidth ? `${el.borderWidth}px solid ${el.borderColor ?? '#1E1B16'}` : undefined,
                    }}
                    onPointerDown={(e) => beginDrag(e, el)}
                    onClick={(e) => { e.stopPropagation(); setSelectedId(el.id) }}
                    onDoubleClick={(e) => {
                      e.stopPropagation()
                      if (el.type === 'text') { setSelectedId(el.id); setEditingId(el.id) }
                    }}
                  >
                    {el.type === 'image' && <img src={el.src} alt="" draggable={false} />}
                    {el.type === 'text' && (
                      <div
                        className="slide-el-text"
                        contentEditable={editingId === el.id}
                        suppressContentEditableWarning
                        onBlur={(e) => updateElement(el.id, { text: e.currentTarget.innerText })}
                        style={{
                          color: el.color,
                          fontSize: el.fontSize ? `${el.fontSize}px` : 16,
                          fontWeight: el.bold ? 600 : 400,
                          fontStyle: el.italic ? 'italic' : 'normal',
                          fontFamily: fontStack(el.fontFamily),
                          textAlign: el.align ?? 'left',
                        }}
                        onDoubleClick={() => setEditingId(el.id)}
                      >
                        {el.text}
                      </div>
                    )}
                    {el.shape === 'line' && <span className="line-fill" style={{ background: el.fill ?? theme.accent }} />}
                    {selectedId === el.id && (
                      <>
                        <span className="el-drag" title="Drag to move" />
                        <span className="el-resize" onPointerDown={(e) => beginResize(e, el)} title="Drag to resize" />
                      </>
                    )}
                  </div>
                ))}
              </div>
            )}
            <div className="slide-controls">
              <button className="btn icon sm ghost" onClick={() => setCurrent(Math.max(0, current - 1))} disabled={current === 0} aria-label="Previous slide"><Icon name="left" size={15} /></button>
              <span>Slide {current + 1} of {slides.length}</span>
              <button className="btn icon sm ghost" onClick={() => setCurrent(Math.min(slides.length - 1, current + 1))} disabled={current >= slides.length - 1} aria-label="Next slide"><Icon name="right" size={15} /></button>
              <span style={{ marginLeft: 10, fontSize: 11.5 }}>
                Click an element to move it · double-click text to edit · Delete removes it
              </span>
            </div>
          </div>
        )}

        {inspectorOpen && (
          <button className="inspector-scrim" aria-label="Close design panel" onClick={() => setInspectorOpen(false)} />
        )}
        {inspectorOpen && (
          <aside className="slide-inspector" aria-label="Design inspector">
            <div className="inspector-head">
              <span>Design</span>
              <button className="btn icon sm ghost" onClick={() => setInspectorOpen(false)} aria-label="Close design panel"><Icon name="x" size={12} /></button>
            </div>

            <section className="inspector-section">
              <h5>Slide</h5>
              <label className="insp-row">
                <span>Background</span>
                <input type="color" value={slide.bg} onChange={(e) => updateSlide({ bg: e.target.value })} aria-label="Slide background colour" />
              </label>
              <label className="insp-row">
                <span>Text colour</span>
                <input type="color" value={slide.color} onChange={(e) => updateSlide({ color: e.target.value })} aria-label="Slide text colour" />
              </label>
              <label className="insp-field">
                <span>Font</span>
                <select className="select" value={slide.fontFamily ?? 'Inter'} onChange={(e) => updateSlide({ fontFamily: e.target.value })}>
                  {fontGroups().map((group) => (
                    <optgroup key={group.group} label={group.group}>
                      {group.fonts.map((font) => <option key={font.value} value={font.value}>{font.label}</option>)}
                    </optgroup>
                  ))}
                </select>
              </label>
              <div className="insp-grid2">
                <label className="insp-field">
                  <span>Title size</span>
                  <input
                    className="field" type="number" min={16} max={96}
                    value={slide.titleSize ?? ''}
                    placeholder="Auto"
                    onChange={(e) => updateSlide({ titleSize: e.target.value ? Number(e.target.value) : undefined })}
                  />
                </label>
                <label className="insp-field">
                  <span>Body size</span>
                  <input
                    className="field" type="number" min={10} max={48}
                    value={slide.bodySize ?? ''}
                    placeholder="Auto"
                    onChange={(e) => updateSlide({ bodySize: e.target.value ? Number(e.target.value) : undefined })}
                  />
                </label>
              </div>
              <label className="insp-row">
                <span>Align</span>
                <select className="select" value={align} onChange={(e) => updateSlide({ align: e.target.value as 'left' | 'center' })}>
                  <option value="left">Left</option>
                  <option value="center">Centre</option>
                </select>
              </label>
              <label className="insp-row">
                <span>Transition</span>
                <select className="select" value={transition} onChange={(e) => updateSlide({ transition: e.target.value as SlideTransition })}>
                  {TRANSITIONS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
                </select>
              </label>
              <div className="insp-actions">
                <button className="btn sm outline" onClick={() => bgImageInput.current?.click()}>
                  <Icon name="image" size={13} /> Background image
                </button>
                {slide.bgImage && (
                  <button className="btn sm ghost danger" onClick={() => updateSlide({ bgImage: undefined })}>Remove</button>
                )}
                <button className="btn sm ghost" onClick={() => applyFontToAll(slide.fontFamily ?? 'Inter')}>
                  Font → all slides
                </button>
              </div>
              <input
                ref={bgImageInput}
                type="file"
                accept="png, jpeg, gif"
                style={{ display: 'none' }}
                onChange={(e) => { setBackgroundImage(e.target.files); e.target.value = '' }}
              />
            </section>

            <section className="inspector-section">
              <h5>Selected element</h5>
              {!selected ? (
                <p className="insp-hint">Click an element on the canvas to style it. Double-click text to edit it.</p>
              ) : (
                <>
                  <div className="insp-type">
                    {selected.type}{selected.type === 'shape' ? ` · ${selected.shape ?? 'rect'}` : ''}
                  </div>
                  <div className="insp-grid2">
                    {(['x', 'y', 'w', 'h'] as const).map((key) => (
                      <label className="insp-field" key={key}>
                        <span>{key.toUpperCase()} %</span>
                        <input
                          className="field" type="number" min={0} max={100} step={0.5}
                          value={Math.round(selected[key] * 10) / 10}
                          onChange={(e) => updateElement(selected.id, {
                            [key]: Math.max(key === 'w' || key === 'h' ? 3 : 0, Math.min(100, Number(e.target.value))),
                          } as Partial<SlideElement>)}
                        />
                      </label>
                    ))}
                  </div>

                  {selected.type === 'text' && (
                    <>
                      <label className="insp-field">
                        <span>Font</span>
                        <select
                          className="select"
                          value={selected.fontFamily ?? slide.fontFamily ?? 'Inter'}
                          onChange={(e) => updateElement(selected.id, { fontFamily: e.target.value })}
                        >
                          {fontGroups().map((group) => (
                            <optgroup key={group.group} label={group.group}>
                              {group.fonts.map((font) => <option key={font.value} value={font.value}>{font.label}</option>)}
                            </optgroup>
                          ))}
                        </select>
                      </label>
                      <div className="insp-grid2">
                        <label className="insp-field">
                          <span>Size</span>
                          <input
                            className="field" type="number" min={8} max={96}
                            value={selected.fontSize ?? 18}
                            onChange={(e) => updateElement(selected.id, { fontSize: Number(e.target.value) })}
                          />
                        </label>
                        <label className="insp-field">
                          <span>Colour</span>
                          <input type="color" value={selected.color ?? slide.color} onChange={(e) => updateElement(selected.id, { color: e.target.value })} />
                        </label>
                      </div>
                      <div className="insp-actions">
                        <button className={`btn sm ${selected.bold ? 'outline' : 'ghost'}`} onClick={() => updateElement(selected.id, { bold: !selected.bold })} aria-label="Bold"><Icon name="bold" size={13} /></button>
                        <button className={`btn sm ${selected.italic ? 'outline' : 'ghost'}`} onClick={() => updateElement(selected.id, { italic: !selected.italic })} aria-label="Italic"><Icon name="italic" size={13} /></button>
                        <select className="select" value={selected.align ?? 'left'} onChange={(e) => updateElement(selected.id, { align: e.target.value as 'left' | 'center' | 'right' })} aria-label="Element alignment">
                          <option value="left">Left</option>
                          <option value="center">Centre</option>
                          <option value="right">Right</option>
                        </select>
                      </div>
                    </>
                  )}

                  {selected.type === 'shape' && (
                    <>
                      <label className="insp-field">
                        <span>Shape</span>
                        <select
                          className="select"
                          value={selected.shape ?? 'rect'}
                          onChange={(e) => {
                            const shape = e.target.value as SlideShape
                            updateElement(selected.id, { shape, radius: shape === 'roundRect' ? 18 : undefined })
                          }}
                        >
                          <option value="rect">Rectangle</option>
                          <option value="roundRect">Rounded box</option>
                          <option value="ellipse">Ellipse</option>
                          <option value="triangle">Triangle</option>
                          <option value="arrow">Arrow</option>
                          <option value="star">Star</option>
                          <option value="line">Line</option>
                        </select>
                      </label>
                      <div className="insp-grid2">
                        <label className="insp-field">
                          <span>Fill</span>
                          <input type="color" value={selected.fill ?? theme.accent} onChange={(e) => updateElement(selected.id, { fill: e.target.value })} />
                        </label>
                        <label className="insp-field">
                          <span>Border</span>
                          <input type="color" value={selected.borderColor ?? '#1E1B16'} onChange={(e) => updateElement(selected.id, { borderColor: e.target.value })} />
                        </label>
                        <label className="insp-field">
                          <span>Border width</span>
                          <input className="field" type="number" min={0} max={12} value={selected.borderWidth ?? 0} onChange={(e) => updateElement(selected.id, { borderWidth: Number(e.target.value) })} />
                        </label>
                        <label className="insp-field">
                          <span>Radius</span>
                          <input className="field" type="number" min={0} max={80} value={selected.radius ?? 0} onChange={(e) => updateElement(selected.id, { radius: Number(e.target.value) })} />
                        </label>
                      </div>
                    </>
                  )}

                  <div className="insp-grid2">
                    <label className="insp-field">
                      <span>Opacity {Math.round((selected.opacity ?? 1) * 100)}%</span>
                      <input type="range" min={0} max={1} step={0.05} value={selected.opacity ?? 1} onChange={(e) => updateElement(selected.id, { opacity: Number(e.target.value) })} />
                    </label>
                    <label className="insp-field">
                      <span>Rotation °</span>
                      <input className="field" type="number" min={-180} max={180} value={selected.rotation ?? 0} onChange={(e) => updateElement(selected.id, { rotation: Number(e.target.value) })} />
                    </label>
                  </div>

                  <div className="insp-actions">
                    <button className="btn sm ghost" onClick={() => duplicateElement(selected.id)}><Icon name="copy" size={12} /> Duplicate</button>
                    <button className="btn sm ghost" onClick={() => bringForward(selected.id)}>Front</button>
                    <button className="btn sm ghost" onClick={() => sendBackward(selected.id)}>Back</button>
                    <button className="btn sm danger" onClick={() => removeElement(selected.id)}><Icon name="trash" size={12} /> Delete</button>
                  </div>
                </>
              )}
            </section>
          </aside>
        )}
      </div>

      {notesOpen && (
        <div className="notes-panel">
          <div className="notes-head">
            <span><Icon name="pencil" size={13} /> Speaker notes · slide {current + 1}</span>
            <button className="btn icon sm ghost" onClick={() => setNotesOpen(false)} aria-label="Close notes"><Icon name="x" size={12} /></button>
          </div>
          <textarea
            value={slide.notes ?? ''}
            onChange={(e) => updateSlide({ notes: e.target.value })}
            placeholder="Only you see these notes. They are not printed with the slides."
            aria-label="Speaker notes"
          />
        </div>
      )}

      <div className="print-deck" aria-hidden="true">
        {slides.map((s) => (
          <div className="print-slide" key={s.id} style={{ background: s.bg, color: s.color }}>
            {s.bgImage && <img className="slide-bg-image" src={s.bgImage} alt="" />}
            <div className="print-face">
              {s.layout !== 'blank' && (
                <h1 style={{ textAlign: s.align ?? 'left', fontFamily: fontStack(s.fontFamily) }}>{s.title}</h1>
              )}
              {s.body && s.layout !== 'blank' && (
                <p style={{ textAlign: s.align ?? 'left', fontFamily: fontStack(s.fontFamily) }}>{s.body}</p>
              )}
              {(s.elements ?? []).map((el) => <StaticElement key={el.id} el={el} />)}
            </div>
          </div>
        ))}
      </div>

      {presenting && (
        <div className="present-overlay">
          <div className="present-stage" onClick={() => setPresentIndex((i) => Math.min(slides.length - 1, i + 1))}>
            <div key={`${presentIndex}-${presentSlide.id}`} onClick={(e) => e.stopPropagation()} style={{ width: 'min(1200px, 95vw)' }}>
              <StaticSlide
                slide={presentSlide}
                accent={theme.accent}
                className={`present-slide anim-${presentSlide.transition ?? 'none'}`}
              />
            </div>
          </div>
          {presentNotes && (
            <div className="present-notes">
              <strong>Speaker notes</strong>
              <p>{presentSlide.notes || 'No notes for this slide.'}</p>
            </div>
          )}
          <div className="present-bar">
            <button onClick={() => setPresentIndex((i) => Math.max(0, i - 1))}>← Previous</button>
            <span>{presentIndex + 1} / {slides.length} · N notes · Esc exit</span>
            <button onClick={() => setPresentNotes((v) => !v)}>Notes</button>
            <button onClick={() => setPresentIndex((i) => Math.min(slides.length - 1, i + 1))}>Next →</button>
            <button onClick={() => setPresenting(false)}>Exit</button>
          </div>
        </div>
      )}
    </div>
  )
}
