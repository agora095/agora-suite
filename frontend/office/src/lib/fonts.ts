export interface FontOption {
  label: string
  value: string
  stack: string
  group: 'Sans' | 'Serif' | 'Mono' | 'Handwriting'
}

/**
 * Curated font pack. The family names are also loaded in index.html
 * (Google Fonts, display=swap) with local fallbacks so the editors remain
 * usable offline and on weak connections.
 */
export const FONTS: FontOption[] = [
  { label: 'Inter', value: 'Inter', stack: "'Inter', system-ui, -apple-system, sans-serif", group: 'Sans' },
  { label: 'DM Sans', value: 'DM Sans', stack: "'DM Sans', 'Inter', sans-serif", group: 'Sans' },
  { label: 'Source Sans 3', value: 'Source Sans 3', stack: "'Source Sans 3', 'Inter', sans-serif", group: 'Sans' },
  { label: 'Arial', value: 'Arial', stack: "Arial, Helvetica, sans-serif", group: 'Sans' },
  { label: 'Verdana', value: 'Verdana', stack: "Verdana, Geneva, sans-serif", group: 'Sans' },
  { label: 'Trebuchet MS', value: 'Trebuchet MS', stack: "'Trebuchet MS', 'Segoe UI', sans-serif", group: 'Sans' },
  { label: 'Newsreader', value: 'Newsreader', stack: "'Newsreader', Georgia, serif", group: 'Serif' },
  { label: 'Lora', value: 'Lora', stack: "'Lora', Georgia, serif", group: 'Serif' },
  { label: 'Merriweather', value: 'Merriweather', stack: "'Merriweather', Georgia, serif", group: 'Serif' },
  { label: 'Playfair Display', value: 'Playfair Display', stack: "'Playfair Display', Georgia, serif", group: 'Serif' },
  { label: 'Georgia', value: 'Georgia', stack: "Georgia, 'Times New Roman', serif", group: 'Serif' },
  { label: 'Times New Roman', value: 'Times New Roman', stack: "'Times New Roman', Times, serif", group: 'Serif' },
  { label: 'Cambria', value: 'Cambria', stack: "Cambria, Georgia, serif", group: 'Serif' },
  { label: 'IBM Plex Mono', value: 'IBM Plex Mono', stack: "'IBM Plex Mono', ui-monospace, monospace", group: 'Mono' },
  { label: 'Courier New', value: 'Courier New', stack: "'Courier New', Courier, monospace", group: 'Mono' },
  { label: 'Consolas', value: 'Consolas', stack: "Consolas, 'Courier New', monospace", group: 'Mono' },
  { label: 'Caveat', value: 'Caveat', stack: "'Caveat', cursive", group: 'Handwriting' },
]

export function fontStack(value?: string): string | undefined {
  if (!value) return undefined
  const found = FONTS.find((font) => font.value === value || font.stack === value || font.label === value)
  return found ? found.stack : value
}

export function fontGroups(): { group: string; fonts: FontOption[] }[] {
  const groups: FontOption['group'][] = ['Sans', 'Serif', 'Mono', 'Handwriting']
  return groups.map((group) => ({ group, fonts: FONTS.filter((font) => font.group === group) }))
}
