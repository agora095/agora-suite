import { Node, mergeAttributes } from '@tiptap/core'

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
