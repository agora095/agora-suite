import { useRef } from 'react'
import type { Editor } from '@tiptap/core'
import { Icon } from '../../../components/icons'
import { fontGroups } from '../../../lib/fonts'
import type { DocSettings } from '../../../types'
import {
  CASE_OPTIONS,
  COLUMN_OPTIONS,
  DOC_TABS,
  FONT_SIZES,
  PAGE_BORDER_OPTIONS,
  PARAGRAPH_SPACING_OPTIONS,
  STYLE_OPTIONS,
  THEME_OPTIONS,
  type DocumentTab,
  type DocTheme,
  type PageBorder,
  type ParagraphSpacing,
  type ViewMode,
} from './editor/presets'

export interface RibbonActive {
  bold: boolean
  italic: boolean
  underline: boolean
  strike: boolean
  superscript: boolean
  subscript: boolean
  bulletList: boolean
  orderedList: boolean
  alignLeft: boolean
  alignCenter: boolean
  alignRight: boolean
  justify: boolean
  inTable: boolean
  painterArmed: boolean
  speaking: boolean
  commentsVisible: boolean
  showRuler: boolean
  showGrid: boolean
  viewMode: ViewMode
}

interface Props {
  editor: Editor | null
  tab: DocumentTab
  onTab: (tab: DocumentTab) => void
  active: RibbonActive
  blockValue: string
  fontSize: string
  fontFamily: string
  settings: Required<DocSettings>
  zoom: number
  onAction: (action: string, value?: string) => void
  onOpen: (dialog: string) => void
  onSetting: (patch: Partial<DocSettings>) => void
}

export function DocRibbon({
  tab,
  onTab,
  active,
  blockValue,
  fontSize,
  fontFamily,
  settings,
  zoom,
  onAction,
  onOpen,
  onSetting,
}: Props) {
  const colorRef = useRef<HTMLInputElement>(null)
  const highlightRef = useRef<HTMLInputElement>(null)
  const pageColorRef = useRef<HTMLInputElement>(null)

  const stopBlur = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('button')) e.preventDefault()
  }

  return (
    <div className="ribbon">
      <div className="ribbon-tabs" role="tablist" aria-label="Document ribbon">
        {DOC_TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            className={`ribbon-tab ${tab === item.id ? 'on' : ''}`}
            onClick={() => onTab(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="toolbar" role="toolbar" aria-label="Formatting" onMouseDown={stopBlur}>
        {tab === 'home' && (
          <>
            <div className="toolgroup" title="Clipboard">
              <button className="tool" onClick={() => onAction('cut')} aria-label="Cut" title="Cut">Cut</button>
              <button className="tool" onClick={() => onAction('copy')} aria-label="Copy" title="Copy"><Icon name="copy" size={15} /></button>
              <button className="tool" onClick={() => onAction('paste')} aria-label="Paste" title="Paste">Paste</button>
              <button
                className={`tool ${active.painterArmed ? 'on' : ''}`}
                onClick={() => onAction('formatPainter')}
                aria-label="Format painter"
                title={active.painterArmed ? 'Apply copied formatting to selection' : 'Copy formatting'}
              >
                <Icon name="pencil" size={15} /> <span className="lbl">{active.painterArmed ? 'Apply' : 'Painter'}</span>
              </button>
            </div>

            <div className="toolgroup" title="Font">
              <select
                className="select"
                value={fontFamily}
                onChange={(e) => onAction('fontFamily', e.target.value)}
                aria-label="Font family"
                title="Font family"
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
                value={fontSize}
                onChange={(e) => onAction('fontSize', e.target.value)}
                aria-label="Font size"
                title="Font size"
              >
                <option value="" disabled>Size</option>
                {FONT_SIZES.map((size) => (
                  <option key={size} value={`${size}px`}>{size}</option>
                ))}
              </select>
              <button className="tool" onClick={() => onAction('shrinkFont')} aria-label="Shrink font" title="Shrink font">A−</button>
              <button className="tool" onClick={() => onAction('growFont')} aria-label="Grow font" title="Grow font">A+</button>
              <button className={`tool ${active.bold ? 'on' : ''}`} onClick={() => onAction('bold')} aria-label="Bold" title="Bold"><Icon name="bold" size={15} /></button>
              <button className={`tool ${active.italic ? 'on' : ''}`} onClick={() => onAction('italic')} aria-label="Italic" title="Italic"><Icon name="italic" size={15} /></button>
              <button className={`tool ${active.underline ? 'on' : ''}`} onClick={() => onAction('underline')} aria-label="Underline" title="Underline"><Icon name="underline" size={15} /></button>
              <button className={`tool ${active.strike ? 'on' : ''}`} onClick={() => onAction('strike')} aria-label="Strikethrough" title="Strikethrough"><Icon name="strike" size={15} /></button>
              <button className="tool" onClick={() => colorRef.current?.click()} aria-label="Text colour" title="Text colour"><Icon name="palette" size={15} /></button>
              <input ref={colorRef} type="color" defaultValue="#1E1B16" className="ribbon-color-input" onChange={(e) => onAction('textColor', e.target.value)} />
              <button className="tool" onClick={() => highlightRef.current?.click()} aria-label="Highlight colour" title="Highlight"><Icon name="highlight" size={15} /></button>
              <input ref={highlightRef} type="color" defaultValue="#f6e6a8" className="ribbon-color-input" onChange={(e) => onAction('highlight', e.target.value)} />
              <button className={`tool ${active.superscript ? 'on' : ''}`} onClick={() => onAction('superscript')} aria-label="Superscript" title="Superscript"><Icon name="superscript" size={15} /></button>
              <button className={`tool ${active.subscript ? 'on' : ''}`} onClick={() => onAction('subscript')} aria-label="Subscript" title="Subscript"><Icon name="subscript" size={15} /></button>
              <select
                className="select"
                defaultValue=""
                onChange={(e) => {
                  const value = e.target.value
                  e.target.value = ''
                  if (value) onAction('changeCase', value)
                }}
                aria-label="Change case"
                title="Change case"
              >
                <option value="" disabled>Case</option>
                {CASE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
              <button className="tool" onClick={() => onAction('clearFormatting')} aria-label="Clear formatting" title="Clear formatting">Clear</button>
            </div>

            <div className="toolgroup" title="Paragraph">
              <button className={`tool ${active.bulletList ? 'on' : ''}`} onClick={() => onAction('bulletList')} aria-label="Bulleted list" title="Bulleted list"><Icon name="ul" size={15} /></button>
              <button className={`tool ${active.orderedList ? 'on' : ''}`} onClick={() => onAction('orderedList')} aria-label="Numbered list" title="Numbered list"><Icon name="ol" size={15} /></button>
              <button className="tool" onClick={() => onAction('decreaseListIndent')} aria-label="Decrease indent" title="Decrease list indent"><Icon name="outdent" size={15} /></button>
              <button className="tool" onClick={() => onAction('increaseListIndent')} aria-label="Increase indent" title="Increase list indent"><Icon name="indent" size={15} /></button>
              <button className={`tool ${active.alignLeft ? 'on' : ''}`} onClick={() => onAction('alignLeft')} aria-label="Align left" title="Align left"><Icon name="alignLeft" size={15} /></button>
              <button className={`tool ${active.alignCenter ? 'on' : ''}`} onClick={() => onAction('alignCenter')} aria-label="Align centre" title="Align centre"><Icon name="alignCenter" size={15} /></button>
              <button className={`tool ${active.alignRight ? 'on' : ''}`} onClick={() => onAction('alignRight')} aria-label="Align right" title="Align right"><Icon name="alignRight" size={15} /></button>
              <button className={`tool ${active.justify ? 'on' : ''}`} onClick={() => onAction('alignJustify')} aria-label="Justify" title="Justify"><Icon name="justify" size={15} /></button>
              <select
                className="select"
                defaultValue=""
                onChange={(e) => {
                  const value = e.target.value
                  if (value) onAction('lineSpacing', value)
                }}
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

            <div className="toolgroup" title="Styles">
              <select
                className="select"
                value={blockValue}
                onChange={(e) => onAction('paragraphStyle', e.target.value)}
                aria-label="Paragraph style"
              >
                {STYLE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
            </div>

            <div className="toolgroup" title="Insert">
              <button className="tool" onClick={() => onOpen('table')} aria-label="Insert table" title="Insert table"><Icon name="table" size={15} /></button>
              <button className="tool" onClick={() => onAction('insertImage')} aria-label="Insert image" title="Insert image"><Icon name="image" size={15} /></button>
              <button className="tool" onClick={() => onAction('insertLink')} aria-label="Insert link" title="Insert link"><Icon name="link" size={15} /></button>
              <button className="tool" onClick={() => onAction('pageBreak')} aria-label="Insert page break" title="Page break (Ctrl+Enter)"><Icon name="pageBreak" size={15} /></button>
            </div>

            {active.inTable && (
              <div className="toolgroup" style={{ background: 'var(--accent-soft)', borderRadius: 7, padding: '0 6px' }}>
                <span style={{ fontSize: 11, color: 'var(--accent)', fontWeight: 600, padding: '0 3px' }}>Table</span>
                <button className="tool" onClick={() => onAction('tableAddRow')} aria-label="Add row below" title="Add row below"><Icon name="rowAdd" size={15} /></button>
                <button className="tool" onClick={() => onAction('tableAddCol')} aria-label="Add column right" title="Add column right"><Icon name="colAdd" size={15} /></button>
                <button className="tool" onClick={() => onAction('tableMerge')} aria-label="Merge cells" title="Merge selected cells"><Icon name="merge" size={15} /></button>
                <button className="tool" onClick={() => onAction('tableDeleteRow')} aria-label="Delete row" title="Delete row"><Icon name="trash" size={14} /></button>
                <button className="tool" onClick={() => onAction('tableDeleteCol')} aria-label="Delete column" title="Delete column">−<Icon name="colAdd" size={12} /></button>
              </div>
            )}

            <div className="toolgroup" title="Editing">
              <button className="tool" onClick={() => onAction('selectAll')} aria-label="Select all" title="Select all">Select all</button>
            </div>
          </>
        )}

        {tab === 'insert' && (
          <>
            <div className="toolgroup" title="Pages">
              <button className="tool" onClick={() => onOpen('cover')} aria-label="Cover page" title="Cover page">Cover page</button>
              <button className="tool" onClick={() => onOpen('setup')} aria-label="Header and footer" title="Header and footer"><Icon name="headerFooter" size={15} /> Header &amp; footer</button>
            </div>
            <div className="toolgroup" title="Illustrations and text">
              <button className="tool" onClick={() => onOpen('shape')} aria-label="Shapes" title="Shapes"><Icon name="grid" size={15} /> Shapes</button>
              <button className="tool" onClick={() => onOpen('textbox')} aria-label="Text box" title="Text box"><Icon name="type" size={15} /> Text box</button>
              <button className="tool" onClick={() => onAction('insertDate')} aria-label="Insert date and time" title="Date &amp; time"><Icon name="clock" size={15} /> Date &amp; time</button>
              <button className="tool" onClick={() => onOpen('symbol')} aria-label="Insert symbol" title="Symbol">Ω Symbol</button>
              <button className="tool" onClick={() => onAction('horizontalRule')} aria-label="Insert horizontal line" title="Horizontal line">— Line</button>
            </div>
            <div className="toolgroup" title="Comments">
              <button className="tool" onClick={() => onOpen('comment')} aria-label="Insert comment" title="New comment">Comment</button>
            </div>
          </>
        )}

        {tab === 'design' && (
          <>
            <div className="toolgroup" title="Style set and theme">
              <label className="ribbon-label" htmlFor="doc-theme-select">Theme</label>
              <select
                id="doc-theme-select"
                className="select"
                value={settings.theme}
                onChange={(e) => onSetting({ theme: e.target.value as DocTheme })}
                aria-label="Document theme"
              >
                {THEME_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
            </div>
            <div className="toolgroup" title="Page background">
              <button className="tool" onClick={() => pageColorRef.current?.click()} aria-label="Page color" title="Page color">
                <Icon name="palette" size={15} /> Page color
              </button>
              <input ref={pageColorRef} type="color" value={settings.pageColor} className="ribbon-color-input" onChange={(e) => onSetting({ pageColor: e.target.value })} aria-label="Page colour picker" />
              <button className="tool" onClick={() => onOpen('watermark')} aria-label="Watermark" title="Watermark">Watermark</button>
              <select
                className="select"
                value={settings.pageBorder}
                onChange={(e) => onSetting({ pageBorder: e.target.value as PageBorder })}
                aria-label="Page border"
              >
                {PAGE_BORDER_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
            </div>
            <div className="toolgroup" title="Paragraph spacing">
              <label className="ribbon-label" htmlFor="doc-spacing-select">Spacing</label>
              <select
                id="doc-spacing-select"
                className="select"
                value={settings.paragraphSpacing}
                onChange={(e) => onSetting({ paragraphSpacing: e.target.value as ParagraphSpacing })}
                aria-label="Paragraph spacing"
              >
                {PARAGRAPH_SPACING_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
            </div>
          </>
        )}

        {tab === 'layout' && (
          <>
            <div className="toolgroup" title="Page setup">
              <button className="tool" onClick={() => onOpen('setup')} aria-label="Layout page setup" title="Page setup"><Icon name="headerFooter" size={15} /> Page setup</button>
              <select
                className="select"
                value={String(settings.columns)}
                onChange={(e) => onSetting({ columns: Number(e.target.value) as 1 | 2 | 3 })}
                aria-label="Columns"
              >
                {COLUMN_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
              <button
                className={`tool ${settings.hyphenation ? 'on' : ''}`}
                onClick={() => onSetting({ hyphenation: !settings.hyphenation })}
                aria-label="Hyphenation"
                title="Hyphenation"
              >
                Hyphenation
              </button>
              <button
                className={`tool ${settings.lineNumbers ? 'on' : ''}`}
                onClick={() => onSetting({ lineNumbers: !settings.lineNumbers })}
                aria-label="Line numbers"
                title="Line numbers"
              >
                Line numbers
              </button>
            </div>
            <div className="toolgroup" title="Paragraph indent">
              <button className="tool" onClick={() => onAction('decreaseParagraphIndent')} aria-label="Decrease paragraph indent" title="Decrease paragraph indent"><Icon name="outdent" size={15} /></button>
              <button className="tool" onClick={() => onAction('increaseParagraphIndent')} aria-label="Increase paragraph indent" title="Increase paragraph indent"><Icon name="indent" size={15} /></button>
              <button className="tool" onClick={() => onAction('pageBreak')} aria-label="Insert break" title="Insert page break">Break</button>
            </div>
          </>
        )}

        {tab === 'references' && (
          <>
            <div className="toolgroup" title="Table of Contents">
              <button className="tool" onClick={() => onAction('insertToc')} aria-label="Insert table of contents" title="Insert Table of Contents">Insert Table of Contents</button>
              <button className="tool" onClick={() => onAction('updateToc')} aria-label="Update table of contents" title="Update Table of Contents">Update TOC</button>
            </div>
            <div className="toolgroup" title="Footnotes and captions">
              <button className="tool" onClick={() => onOpen('footnote')} aria-label="Insert footnote" title="Insert footnote">Footnote</button>
              <button className="tool" onClick={() => onOpen('caption')} aria-label="Insert caption" title="Insert caption">Caption</button>
            </div>
          </>
        )}

        {tab === 'review' && (
          <>
            <div className="toolgroup" title="Proofing">
              <button className="tool" onClick={() => onOpen('wordCount')} aria-label="Word count" title="Word count">Word count</button>
              <button
                className={`tool ${active.speaking ? 'on' : ''}`}
                onClick={() => onAction('readAloud')}
                aria-label="Read aloud"
                title={active.speaking ? 'Stop reading' : 'Read aloud'}
              >
                <Icon name={active.speaking ? 'x' : 'play'} size={15} /> {active.speaking ? 'Stop' : 'Read aloud'}
              </button>
            </div>
            <div className="toolgroup" title="Comments">
              <button className="tool" onClick={() => onOpen('comment')} aria-label="New comment" title="New comment">New comment</button>
              <button
                className={`tool ${active.commentsVisible ? 'on' : ''}`}
                onClick={() => onAction('toggleComments')}
                aria-label="Show comments"
                title="Show comments"
              >
                Show comments
              </button>
            </div>
            <div className="toolgroup" title="Protect">
              <button
                className={`tool ${settings.readOnly ? 'on' : ''}`}
                onClick={() => onAction('toggleReadOnly')}
                aria-label="Read-only mode"
                title="Restrict editing"
              >
                <Icon name="settings" size={15} /> {settings.readOnly ? 'Unlock editing' : 'Read-only'}
              </button>
            </div>
          </>
        )}

        {tab === 'view' && (
          <>
            <div className="toolgroup" title="Views">
              <button className={`tool ${active.viewMode === 'print' ? 'on' : ''}`} onClick={() => onAction('viewMode', 'print')} aria-label="Print layout" title="Print layout">Print layout</button>
              <button className={`tool ${active.viewMode === 'web' ? 'on' : ''}`} onClick={() => onAction('viewMode', 'web')} aria-label="Web layout" title="Web layout">Web layout</button>
              <button className={`tool ${active.viewMode === 'read' ? 'on' : ''}`} onClick={() => onAction('viewMode', 'read')} aria-label="Read mode" title="Read mode">Read mode</button>
            </div>
            <div className="toolgroup" title="Show">
              <button className={`tool ${active.showRuler ? 'on' : ''}`} onClick={() => onAction('toggleRuler')} aria-label="Ruler" title="Ruler">Ruler</button>
              <button className={`tool ${active.showGrid ? 'on' : ''}`} onClick={() => onAction('toggleGrid')} aria-label="Gridlines" title="Gridlines">Gridlines</button>
              <button className="tool" onClick={() => onAction('toggleOutline')} aria-label="Navigation pane" title="Navigation pane">Navigation pane</button>
            </div>
            <div className="toolgroup" title="Zoom">
              <button className="tool" onClick={() => onAction('zoomOut')} aria-label="Zoom out" title="Zoom out">−</button>
              <select className="select" value={zoom} onChange={(e) => onAction('setZoom', e.target.value)} aria-label="Zoom">
                <option value={80}>80%</option>
                <option value={90}>90%</option>
                <option value={100}>100%</option>
                <option value={110}>110%</option>
                <option value={125}>125%</option>
              </select>
              <button className="tool" onClick={() => onAction('zoomIn')} aria-label="Zoom in" title="Zoom in">+</button>
              <button className="tool" onClick={() => onAction('zoomReset')} aria-label="Zoom 100%" title="Zoom 100%">100%</button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
