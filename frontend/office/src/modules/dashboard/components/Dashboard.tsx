import React, { useMemo, useRef, useState } from 'react'
import { Icon } from '../../../components/icons'
import { formatWhen } from '../../../lib/storage'
import { type EngineHealth } from '../../../lib/engine'
import type { FileKind, OfficeFile } from '../../../types'
import { moduleGateway } from '../../../core/gateway'

export interface DashboardProps {
  files: OfficeFile[]
  viewerName: string
  engine: EngineHealth | null
  engineChecked: boolean
  onRefreshEngine: () => Promise<EngineHealth | null>
  onCreate: (kind: FileKind) => void
  onCreateAttendance: () => void
  onOpen: (id: string) => void
  onStar: (id: string) => void
  onDelete: (id: string) => void
  onDuplicate: (id: string) => void
  onRename: (id: string, name: string) => void
  onImportFile: (file: File) => void
  toast: (message: string) => void
}

const kindLabel = (kind: FileKind) => moduleGateway.forKind(kind)?.name ?? kind
const kindIcon = (kind: FileKind) => kind

function greeting() {
  const h = new Date().getHours()
  if (h < 12) return 'Good morning'
  if (h < 17) return 'Good afternoon'
  return 'Good evening'
}

function initials(name: string) {
  const parts = name.replace(/^(Dr|Prof|Engr|Mr|Mrs|Ms)\.?\s+/i, '').trim().split(/\s+/)
  const letters = `${parts[0]?.[0] ?? ''}${parts[parts.length - 1]?.[0] ?? ''}`
  return letters.toUpperCase() || 'AG'
}

export function Dashboard({
  files, viewerName, engine, engineChecked, onRefreshEngine,
  onCreate, onCreateAttendance, onOpen, onStar, onDelete, onDuplicate,
  onRename, onImportFile, toast,
}: DashboardProps) {
  const [tab, setTab] = useState<'recent' | 'starred' | 'all'>('recent')
  const [query, setQuery] = useState('')
  const [menuFor, setMenuFor] = useState<string | null>(null)
  const [renaming, setRenaming] = useState<OfficeFile | null>(null)
  const [deleting, setDeleting] = useState<OfficeFile | null>(null)
  const [renameValue, setRenameValue] = useState('')
  const [refreshing, setRefreshing] = useState(false)
  const importRef = useRef<HTMLInputElement>(null)

  const visible = useMemo(() => {
    let list = [...files]
    if (tab === 'starred') list = list.filter((f) => f.starred)
    if (query.trim()) {
      const q = query.trim().toLowerCase()
      list = list.filter((f) => f.name.toLowerCase().includes(q))
    }
    list.sort((a, b) => b.updatedAt - a.updatedAt)
    return list
  }, [files, tab, query])

  const engineState = !engineChecked
    ? 'checking'
    : engine?.ok
      ? engine.engine.available ? 'ready' : 'warn'
      : 'offline'
  const engineBody = !engineChecked
    ? 'Checking the conversion service.'
    : engine?.ok
      ? engine.engine.available
        ? 'Ready for DOCX, XLSX and PPTX.'
        : 'Converter unavailable.'
      : 'Optional. Start it to import DOCX, XLSX and PPTX.'

  function beginRename(file: OfficeFile) {
    setRenaming(file)
    setRenameValue(file.name)
    setMenuFor(null)
  }

  async function refreshEngine() {
    setRefreshing(true)
    try {
      await onRefreshEngine()
    } finally {
      setRefreshing(false)
    }
  }

  const heading = tab === 'starred' ? 'Starred files' : tab === 'all' ? 'All files' : 'Recent files'
  const countText = `${visible.length} ${visible.length === 1 ? 'file' : 'files'}`

  return (
    <div className="app">
      <aside className="sidenav" aria-label="Office workspace">
        <a className="brand" href="#" onClick={(e) => e.preventDefault()}>
          <span className="brand-mark">A</span>
          <span className="brand-name">Agora <em>Office</em></span>
        </a>

        <nav className="sidenav-nav" aria-label="Primary">
          <p className="sidenav-label">Workspace</p>
          <button
            type="button"
            className={`sidenav-item ${tab === 'recent' ? 'on' : ''}`}
            onClick={() => setTab('recent')}
            aria-label="Home"
          >
            <Icon name="folder" size={17} /> <span>Home</span>
          </button>

          <p className="sidenav-label">Create</p>
          <button type="button" className="sidenav-item" onClick={() => onCreate('doc')} aria-label="New document">
            <Icon name="doc" size={17} /> <span>Document</span>
          </button>
          <button type="button" className="sidenav-item" onClick={() => onCreate('sheet')} aria-label="New spreadsheet">
            <Icon name="sheet" size={17} /> <span>Spreadsheet</span>
          </button>
          <button type="button" className="sidenav-item" onClick={() => onCreate('slides')} aria-label="New presentation">
            <Icon name="slides" size={17} /> <span>Presentation</span>
          </button>
          <button type="button" className="sidenav-item" onClick={onCreateAttendance} aria-label="Attendance">
            <Icon name="cap" size={17} /> <span>Attendance</span>
          </button>
        </nav>

        <div className="sidenav-foot">
          <button
            type="button"
            className="profile-chip"
            onClick={() => toast(`Signed in as ${viewerName} · Agora portal`)}
            title="Agora profile"
          >
            <span className="avatar">{initials(viewerName)}</span>
            <span>
              <strong>{viewerName}</strong>
              <em>Lecturer workspace</em>
            </span>
          </button>
        </div>
      </aside>

      <div className="workspace">
        <header className="workbar">
          <div className="crumbs">
            <span>Workspace</span>
            <Icon name="right" size={13} />
            <strong>Dashboard</strong>
          </div>

          <div className="searchbox">
            <span className="search-icon"><Icon name="search" size={15} /></span>
            <input
              className="field"
              placeholder="Search files…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search files"
            />
          </div>
        </header>

        <main className="dash">
          <section className="hero">
            <div>
              <p className="eyebrow">Agora workspace</p>
              <h1 className="dash-title">{greeting()}, {viewerName}.</h1>
              <p className="dash-sub">
                Documents, sheets and slides for your Agora courses.
              </p>
            </div>
            <div className="hero-actions">
              <button className="btn outline" onClick={() => importRef.current?.click()}>
                <Icon name="upload" size={15} /> Import file
              </button>
              <button className="btn primary" onClick={() => onCreate('doc')}>
                <Icon name="plus" size={15} /> New file
              </button>
              <input
                ref={importRef}
                type="file"
                accept=".csv,.txt,.html,.json,.docx,.doc,.odt,.rtf,.xlsx,.ods,.pptx"
                style={{ display: 'none' }}
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  if (f) onImportFile(f)
                  e.target.value = ''
                }}
              />
            </div>
          </section>

          <div className="dash-layout">
            <div className="dash-main">
              <section className="quick-grid" aria-label="Create a file">
                {moduleGateway.creators().map((creator) => {
                  const kind = creator.fileKind
                  if (!kind) return null
                  return (
                    <button
                      key={creator.id}
                      className="quick-card"
                      style={{
                        ['--tint' as string]: creator.tint ?? 'var(--accent-soft)',
                        ['--tone' as string]: creator.tone ?? 'var(--accent)',
                      }}
                      onClick={() => onCreate(kind)}
                    >
                      <span className="quick-icon"><Icon name={kind} size={21} /></span>
                      <span className="quick-copy">
                        <span className="quick-title">{creator.createLabel}</span>
                        <span className="quick-desc">{creator.createDescription}</span>
                      </span>
                      <span className="quick-arrow"><Icon name="right" size={15} /></span>
                    </button>
                  )
                })}
              </section>

              <div className="files-head">
                <div>
                  <h2 className="section-title">{heading}</h2>
                  <p className="section-sub">{countText}</p>
                </div>
                <div className="seg" role="tablist" aria-label="Filter files">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={tab === 'recent'}
                    className={tab === 'recent' ? 'on' : ''}
                    onClick={() => setTab('recent')}
                  >
                    Recent
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={tab === 'starred'}
                    className={tab === 'starred' ? 'on' : ''}
                    onClick={() => setTab('starred')}
                  >
                    Starred
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={tab === 'all'}
                    className={tab === 'all' ? 'on' : ''}
                    onClick={() => setTab('all')}
                  >
                    All files
                  </button>
                </div>
              </div>

              {visible.length === 0 ? (
                <div className="empty">
                  <span style={{ color: 'var(--line-strong)' }}>
                    <Icon name="folder" size={38} strokeWidth={1.25} />
                  </span>
                  <h3>{query ? 'No files match your search' : tab === 'starred' ? 'No starred files yet' : 'Your workspace is ready'}</h3>
                  <p>
                    {query
                      ? 'Try a different name, or clear the search.'
                      : 'Choose a format above to get started.'}
                  </p>
                  {!query && (
                    <button className="btn primary" onClick={() => onCreate('doc')}>
                      <Icon name="plus" size={15} /> Create your first file
                    </button>
                  )}
                </div>
              ) : (
                <div className="files-grid">
                  {visible.map((file) => (
                    <article
                      key={file.id}
                      className="file-card"
                      onClick={() => onOpen(file.id)}
                      onKeyDown={(e) => { if (e.key === 'Enter') onOpen(file.id) }}
                      tabIndex={0}
                      role="button"
                      aria-label={`Open ${file.name}`}
                    >
                      <div className="file-top">
                        <span className={`file-icon ${file.kind}`}><Icon name={kindIcon(file.kind)} size={19} /></span>
                        <button
                          className={`star-btn ${file.starred ? 'on' : ''}`}
                          aria-label={file.starred ? 'Unstar file' : 'Star file'}
                          onClick={(e) => { e.stopPropagation(); onStar(file.id) }}
                        >
                          <Icon name="star" size={15} />
                        </button>
                      </div>
                      <h3 className="file-name">{file.name}</h3>
                      <div className="file-meta">
                        <span>{formatWhen(file.updatedAt)}</span>
                        <span className="kind-tag">{kindLabel(file.kind)}</span>
                      </div>

                      <div className="file-menu-btn" onClick={(e) => e.stopPropagation()}>
                        <div className="menu-wrap">
                          <button
                            className="btn icon sm ghost"
                            aria-label="File actions"
                            onClick={() => setMenuFor(menuFor === file.id ? null : file.id)}
                          >
                            <Icon name="more" size={15} />
                          </button>
                          {menuFor === file.id && (
                            <div className="menu" style={{ bottom: 'calc(100% + 4px)', top: 'auto' }} onClick={(e) => e.stopPropagation()}>
                              <button onClick={() => onOpen(file.id)}><Icon name="external" size={14} /> Open</button>
                              <button onClick={() => beginRename(file)}><Icon name="pencil" size={14} /> Rename</button>
                              <button onClick={() => { onDuplicate(file.id); setMenuFor(null) }}><Icon name="copy" size={14} /> Duplicate</button>
                              <button onClick={() => { onStar(file.id); setMenuFor(null) }}><Icon name="star" size={14} /> {file.starred ? 'Unstar' : 'Star'}</button>
                              <div className="sep" />
                              <button className="danger" onClick={() => { setDeleting(file); setMenuFor(null) }}><Icon name="trash" size={14} /> Delete</button>
                            </div>
                          )}
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}

              <p className="dash-foot">Autosaved in this browser.</p>
            </div>

            <aside className="rail" aria-label="Workspace details">
              <section className="rail-card classroom-card">
                <div className="rail-head">
                  <span className="rail-icon sky"><Icon name="cap" size={18} /></span>
                  <div>
                    <h3>Agora Classroom</h3>
                  </div>
                  <span className="live-tag">Live</span>
                </div>
                <p className="rail-copy">CSC 301 · CSC 305 · 40 students</p>
                <button className="btn rail-btn" onClick={onCreateAttendance}>
                  <Icon name="sheet" size={15} /> Open attendance sheet
                </button>
              </section>

              <section className="rail-card engine-card">
                <div className="rail-head">
                  <span className={`rail-icon ${engineState}`}><Icon name="cloud" size={18} /></span>
                  <div>
                    <h3>Office engine</h3>
                  </div>
                  <span className={`engine-dot ${engineState}`} />
                </div>
                <p className="rail-copy">{engineBody}</p>
                <button
                  className="btn rail-btn subtle"
                  onClick={() => void refreshEngine()}
                  disabled={refreshing}
                >
                  <Icon name="replace" size={14} /> {refreshing ? 'Checking…' : 'Check again'}
                </button>
              </section>

              <section className="rail-card tip-card">
                <span className="tip-kicker"><Icon name="sparkles" size={14} /> Tip</span>
                <p>Name files by course and week — e.g. “CSC 301 · Week 04”.</p>
              </section>
            </aside>
          </div>
        </main>
      </div>

      {menuFor && <div style={{ position: 'fixed', inset: 0, zIndex: 50 }} onClick={() => setMenuFor(null)} />}

      {renaming && (
        <div className="modal-backdrop" onClick={() => setRenaming(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3>Rename file</h3>
            <p>Give this {kindLabel(renaming.kind).toLowerCase()} a clear name.</p>
            <input
              className="field"
              autoFocus
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && renameValue.trim()) { onRename(renaming.id, renameValue.trim()); setRenaming(null) }
                if (e.key === 'Escape') setRenaming(null)
              }}
              aria-label="File name"
            />
            <div className="modal-actions">
              <button className="btn outline" onClick={() => setRenaming(null)}>Cancel</button>
              <button
                className="btn primary"
                disabled={!renameValue.trim()}
                onClick={() => { onRename(renaming.id, renameValue.trim()); setRenaming(null) }}
              >
                Save name
              </button>
            </div>
          </div>
        </div>
      )}

      {deleting && (
        <div className="modal-backdrop" onClick={() => setDeleting(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3>Delete “{deleting.name}”?</h3>
            <p>This removes the file from this browser. It cannot be undone.</p>
            <div className="modal-actions">
              <button className="btn outline" onClick={() => setDeleting(null)}>Cancel</button>
              <button className="btn danger" onClick={() => { onDelete(deleting.id); setDeleting(null) }}>Delete file</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
