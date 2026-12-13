import StarterKit from '@tiptap/starter-kit'
import { TextStyleKit } from '@tiptap/extension-text-style/text-style-kit'
import Highlight from '@tiptap/extension-highlight'
import TextAlign from '@tiptap/extension-text-align'
import Image from '@tiptap/extension-image'
import { TableKit } from '@tiptap/extension-table'
import Superscript from '@tiptap/extension-superscript'
import Subscript from '@tiptap/extension-subscript'
import { PageBreak } from './extensions'

/**
 * The document schema. Kept in one place so the editor, the AI features and
 * any future server-side rendering all share the exact same node/mark set.
 */
export function buildDocExtensions() {
  return [
    StarterKit.configure({
      heading: { levels: [1, 2, 3] },
      link: { openOnClick: false, autolink: true, linkOnPaste: true },
    }),
    // textStyle + colour + background + font family/size + line height
    TextStyleKit.configure({
      textStyle: { mergeNestedSpanStyles: true },
    }),
    Highlight.configure({ multicolor: true }),
    TextAlign.configure({ types: ['heading', 'paragraph'] }),
    Image.configure({ allowBase64: true }),
    TableKit.configure({ table: { resizable: false } }),
    Superscript,
    Subscript,
    PageBreak,
  ]
}
