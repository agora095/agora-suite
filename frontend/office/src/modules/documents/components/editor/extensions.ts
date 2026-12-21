import { Mark, Node, mergeAttributes } from '@tiptap/core'
import Paragraph from '@tiptap/extension-paragraph'
import Heading from '@tiptap/extension-heading'

/**
 * Page break node.
 *
 * Renders exactly the `.page-break` markup the print stylesheet and the
 * pagination counter already expect, so screen and print stay consistent.
 */
export const PageBreak = Node.create({
  name: 'pageBreak',
  group: 'block',
  atom: true,
  selectable: true,
  draggable: false,

  parseHTML() {
    return [{ tag: 'div[data-page-break]' }, { tag: 'div.page-break' }]
  },

  renderHTML({ HTMLAttributes }) {
    return [
      'div',
      mergeAttributes(HTMLAttributes, { 'data-page-break': 'true', class: 'page-break' }),
      ['span', {}, 'Page break'],
    ]
  },
})

function readIndent(element: HTMLElement): number {
  const value = Number(element.getAttribute('data-indent') ?? 0)
  return Number.isFinite(value) ? Math.max(0, Math.min(8, value)) : 0
}

function indentAttributes(indent: number) {
  return indent
    ? { 'data-indent': String(indent), style: `margin-left: ${indent * 24}px` }
    : {}
}

/** Paragraphs gain Word-like paragraph indent and paragraph style names. */
export const ParagraphIndent = Paragraph.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      indent: {
        default: 0,
        parseHTML: (element) => readIndent(element as HTMLElement),
        renderHTML: (attributes) => indentAttributes(Number(attributes.indent ?? 0)),
      },
      docStyle: {
        default: null,
        parseHTML: (element) => (element as HTMLElement).getAttribute('data-doc-style'),
        renderHTML: (attributes) =>
          attributes.docStyle ? { 'data-doc-style': String(attributes.docStyle) } : {},
      },
    }
  },
})

/** Headings can be indented like paragraphs. */
export const HeadingIndent = Heading.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      indent: {
        default: 0,
        parseHTML: (element) => readIndent(element as HTMLElement),
        renderHTML: (attributes) => indentAttributes(Number(attributes.indent ?? 0)),
      },
    }
  },
})

/** Word-style shape inserted as a block. */
export const Shape = Node.create({
  name: 'shape',
  group: 'block',
  atom: true,
  selectable: true,
  draggable: true,

  addAttributes() {
    return {
      kind: { default: 'rounded' },
      color: { default: '#8a3b34' },
      label: { default: '' },
    }
  },

  parseHTML() {
    return [{ tag: 'div[data-shape]' }]
  },

  renderHTML({ node }) {
    const kind = String(node.attrs.kind ?? 'rounded')
    const label = String(node.attrs.label ?? '')
    return [
      'div',
      {
        'data-shape': kind,
        class: `doc-shape doc-shape-${kind}`,
        style: `--shape-color: ${String(node.attrs.color ?? '#8a3b34')}`,
        title: label || `Shape: ${kind}`,
      },
      ['span', { class: 'doc-shape-label' }, label],
    ]
  },
})

/** Editable text box / callout block. */
export const TextBox = Node.create({
  name: 'textBox',
  group: 'block',
  content: 'block+',
  defining: true,
  draggable: true,

  addAttributes() {
    return {
      variant: { default: 'simple' },
    }
  },

  parseHTML() {
    return [{ tag: 'div[data-textbox]' }]
  },

  renderHTML({ node, HTMLAttributes }) {
    return [
      'div',
      mergeAttributes(HTMLAttributes, {
        'data-textbox': 'true',
        'data-variant': String(node.attrs.variant ?? 'simple'),
        class: 'doc-textbox',
      }),
      0,
    ]
  },
})

export interface TocItem {
  level: number
  text: string
  page: number
  index: number
}

/** Generated Table of Contents block. Re-rendered from heading attrs. */
export const TableOfContents = Node.create({
  name: 'tableOfContents',
  group: 'block',
  atom: true,
  selectable: true,
  draggable: false,

  addAttributes() {
    return {
      title: { default: 'Table of Contents' },
      items: { default: [] },
      updatedAt: { default: 0 },
    }
  },

  parseHTML() {
    return [{ tag: 'nav[data-toc]' }]
  },

  renderHTML({ node }) {
    const items = Array.isArray(node.attrs.items) ? (node.attrs.items as TocItem[]) : []
    const rows = items.map((item) => [
      'div',
      {
        class: `doc-toc-row lvl-${item.level}`,
        'data-toc-index': String(item.index),
        title: `Go to: ${item.text}`,
      },
      ['span', { class: 'doc-toc-text' }, item.text],
      ['span', { class: 'doc-toc-leader' }, '\u00a0'],
      ['span', { class: 'doc-toc-page' }, String(item.page)],
    ])
    return [
      'nav',
      {
        'data-toc': 'true',
        class: 'doc-toc',
        'aria-label': String(node.attrs.title ?? 'Table of Contents'),
      },
      ['div', { class: 'doc-toc-title' }, String(node.attrs.title ?? 'Table of Contents')],
      ...rows,
    ]
  },
})

/** Inline footnote reference. Text is stored on the node and listed at the page foot. */
export const Footnote = Node.create({
  name: 'footnote',
  group: 'inline',
  inline: true,
  atom: true,
  selectable: true,

  addAttributes() {
    return {
      id: { default: '' },
      text: { default: '' },
    }
  },

  parseHTML() {
    return [{ tag: 'sup[data-footnote-id]' }]
  },

  renderHTML({ node }) {
    return [
      'sup',
      {
        'data-footnote-id': String(node.attrs.id ?? ''),
        class: 'doc-footnote-ref',
        title: String(node.attrs.text ?? ''),
      },
    ]
  },
})

/** Comment anchor mark. The sidebar reads the comment text from the mark. */
export const CommentMark = Mark.create({
  name: 'comment',
  inclusive: false,
  spanning: true,
  excludes: '',

  addAttributes() {
    return {
      id: { default: null },
      text: { default: '' },
      author: { default: 'You' },
      createdAt: { default: 0 },
    }
  },

  parseHTML() {
    return [
      {
        tag: 'span[data-comment-id]',
        getAttrs: (element) => {
          const el = element as HTMLElement
          return {
            id: el.getAttribute('data-comment-id'),
            text: el.getAttribute('data-comment-text') ?? '',
            author: el.getAttribute('data-comment-author') ?? 'You',
            createdAt: Number(el.getAttribute('data-comment-created') ?? 0),
          }
        },
      },
    ]
  },

  renderHTML({ mark }) {
    const attrs = mark.attrs
    return [
      'span',
      {
        'data-comment-id': String(attrs.id ?? ''),
        'data-comment-text': String(attrs.text ?? ''),
        'data-comment-author': String(attrs.author ?? 'You'),
        'data-comment-created': String(attrs.createdAt ?? 0),
        class: 'doc-comment-mark',
        title: `Comment: ${String(attrs.text ?? '')}`,
      },
      0,
    ]
  },
})
