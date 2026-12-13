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
