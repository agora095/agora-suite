import type { JSONContent } from '@tiptap/core'

/** Count nodes of a given type anywhere in a TipTap document. */
export function countNodes(doc: JSONContent | null | undefined, type: string): number {
  if (!doc) return 0
  let count = doc.type === type ? 1 : 0
  for (const child of doc.content ?? []) count += countNodes(child, type)
  return count
}

export interface HeadingEntry {
  level: number
  text: string
  index: number
}

/** Flatten plain text from a node tree. */
function nodeText(node: JSONContent): string {
  if (typeof node.text === 'string') return node.text
  return (node.content ?? []).map(nodeText).join('')
}

/** Collect headings in document order for the outline panel. */
export function collectHeadings(doc: JSONContent | null | undefined): HeadingEntry[] {
  if (!doc) return []
  const out: HeadingEntry[] = []
  for (const node of doc.content ?? []) {
    if (node.type === 'heading') {
      const text = nodeText(node).trim()
      if (text) out.push({ level: Number(node.attrs?.level ?? 1), text, index: out.length })
    }
  }
  return out
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/**
 * Replace text inside a TipTap document tree without touching marks/structure.
 * Returns the new document and how many replacements were made.
 */
export function replaceTextInDoc(
  doc: JSONContent,
  find: string,
  replacement: string,
  matchCase: boolean,
): { doc: JSONContent; count: number } {
  if (!find) return { doc, count: 0 }
  const re = new RegExp(escapeRegExp(find), matchCase ? 'g' : 'gi')
  let count = 0

  function walk(node: JSONContent): JSONContent {
    const next: JSONContent = { ...node }
    if (typeof node.text === 'string') {
      const matches = node.text.match(re)
      if (matches) {
        count += matches.length
        next.text = node.text.replace(re, replacement)
      }
    }
    if (node.content) next.content = node.content.map(walk)
    return next
  }

  return { doc: walk(doc), count }
}

export interface TocEntry {
  level: number
  text: string
  page: number
  index: number
}

/** Build Table of Contents entries with approximate page numbers from page breaks. */
export function collectTocEntries(doc: JSONContent | null | undefined): TocEntry[] {
  if (!doc) return []
  const out: TocEntry[] = []
  let page = 1
  for (const node of doc.content ?? []) {
    if (node.type === 'pageBreak') {
      page += 1
      continue
    }
    if (node.type === 'heading') {
      const text = nodeText(node).trim()
      if (text) {
        out.push({
          level: Number(node.attrs?.level ?? 1),
          text,
          page,
          index: out.length,
        })
      }
    }
  }
  return out
}

export interface FootnoteEntry {
  id: string
  text: string
  number: number
}

/** Collect footnote references in document order. */
export function collectFootnotes(doc: JSONContent | null | undefined): FootnoteEntry[] {
  if (!doc) return []
  const out: FootnoteEntry[] = []
  function walk(node: JSONContent) {
    if (node.type === 'footnote') {
      out.push({
        id: String(node.attrs?.id ?? ''),
        text: String(node.attrs?.text ?? ''),
        number: out.length + 1,
      })
    }
    for (const child of node.content ?? []) walk(child)
  }
  walk(doc)
  return out
}

export interface CommentEntry {
  id: string
  text: string
  author: string
  createdAt: number
}

/** Collect unique comment anchors from marks in document order. */
export function collectComments(doc: JSONContent | null | undefined): CommentEntry[] {
  if (!doc) return []
  const seen = new Set<string>()
  const out: CommentEntry[] = []
  function walk(node: JSONContent) {
    for (const mark of node.marks ?? []) {
      if (mark.type !== 'comment') continue
      const id = String(mark.attrs?.id ?? '')
      if (!id || seen.has(id)) continue
      seen.add(id)
      out.push({
        id,
        text: String(mark.attrs?.text ?? ''),
        author: String(mark.attrs?.author ?? 'You'),
        createdAt: Number(mark.attrs?.createdAt ?? 0),
      })
    }
    for (const child of node.content ?? []) walk(child)
  }
  walk(doc)
  return out
}

/** Count paragraphs carrying a given docStyle (for example captions). */
export function countParagraphStyle(
  doc: JSONContent | null | undefined,
  style: string,
): number {
  if (!doc) return 0
  let count = 0
  function walk(node: JSONContent) {
    if (node.type === 'paragraph' && node.attrs?.docStyle === style) count += 1
    for (const child of node.content ?? []) walk(child)
  }
  walk(doc)
  return count
}
