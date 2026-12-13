import React from 'react'

type IconName =
  | 'doc' | 'sheet' | 'slides' | 'plus' | 'search' | 'star' | 'more'
  | 'back' | 'save' | 'undo' | 'redo' | 'bold' | 'italic' | 'underline'
  | 'strike' | 'ul' | 'ol' | 'alignLeft' | 'alignCenter' | 'alignRight'
  | 'table' | 'image' | 'link' | 'download' | 'print' | 'trash' | 'copy'
  | 'pencil' | 'x' | 'left' | 'right' | 'play' | 'type' | 'palette'
  | 'upload' | 'chart' | 'check' | 'sparkles' | 'cap' | 'cloud' | 'users'
  | 'clock' | 'folder' | 'external' | 'sort' | 'replace' | 'grid' | 'present'
  | 'menu' | 'settings' | 'superscript' | 'subscript' | 'indent' | 'outdent'
  | 'highlight' | 'pageBreak' | 'template' | 'outline' | 'justify' | 'rowAdd'
  | 'colAdd' | 'merge' | 'headerFooter' | 'lineSpacing'

const P: Record<IconName, React.ReactNode> = {
  doc: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6M8 13h8M8 17h6M8 9h2" /></>,
  sheet: <><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M3 9h18M3 15h18M9 3v18M15 3v18" /></>,
  slides: <><rect x="2" y="3" width="20" height="14" rx="2" /><path d="M12 17v4M8 21h8" /><path d="M7 8h10M7 11h6" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></>,
  star: <path d="m12 3 2.7 5.6 6.2.9-4.5 4.3 1.1 6.2L12 17l-5.5 3 1.1-6.2L3.1 9.5l6.2-.9z" />,
  more: <><circle cx="5" cy="12" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" /></>,
  back: <path d="M19 12H5M12 19l-7-7 7-7" />,
  save: <><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" /><path d="M17 21v-8H7v8M7 3v5h8" /></>,
  undo: <path d="M9 14 4 9l5-5" />,
  redo: <path d="m15 14 5-5-5-5" />,
  bold: <path d="M6 4h8a4 4 0 0 1 0 8H6zM6 12h9a4 4 0 0 1 0 8H6z" />,
  italic: <path d="M19 4h-9M14 20H5M15 4 9 20" />,
  underline: <path d="M6 4v6a6 6 0 0 0 12 0V4M4 20h16" />,
  strike: <><path d="M16 4H9a3 3 0 0 0-2.8 4M14 12a4 4 0 0 1 0 8H6M4 12h16" /></>,
  ul: <><path d="M8 6h13M8 12h13M8 18h13" /><circle cx="4" cy="6" r="1" /><circle cx="4" cy="12" r="1" /><circle cx="4" cy="18" r="1" /></>,
  ol: <><path d="M10 6h11M10 12h11M10 18h11" /><path d="M4 6h1v4M4 10h2M6 18H4c0-1 2-2 2-3s-1-1.5-2-1" /></>,
  alignLeft: <path d="M3 6h18M3 12h12M3 18h15" />,
  alignCenter: <path d="M3 6h18M6 12h12M4 18h16" />,
  alignRight: <path d="M3 6h18M9 12h12M6 18h15" />,
  table: <><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M3 9h18M3 15h18M9 3v18M15 3v18" /></>,
  image: <><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><path d="m21 15-5-5L5 21" /></>,
  link: <><path d="M10 13a5 5 0 0 0 7 0l2-2a5 5 0 0 0-7-7l-1 1" /><path d="M14 11a5 5 0 0 0-7 0l-2 2a5 5 0 0 0 7 7l1-1" /></>,
  download: <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3" />,
  print: <><path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" /><rect x="6" y="14" width="12" height="8" /></>,
  trash: <><path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6M10 11v6M14 11v6" /></>,
  copy: <><rect x="9" y="9" width="12" height="12" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></>,
  pencil: <path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" />,
  x: <path d="M18 6 6 18M6 6l12 12" />,
  left: <path d="m15 18-6-6 6-6" />,
  right: <path d="m9 18 6-6-6-6" />,
  play: <path d="m6 3 15 9-15 9z" />,
  type: <path d="M4 7V5h16v2M9 5v14M15 19h-6" />,
  palette: <><circle cx="12" cy="12" r="9" /><circle cx="8" cy="9" r="1" /><circle cx="15" cy="9" r="1" /><circle cx="9" cy="15" r="1" /><path d="M12 21a9 9 0 0 0 0-18" /></>,
  upload: <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12" />,
  chart: <path d="M3 3v18h18M8 17V9M13 17V5M18 17v-6" />,
  check: <path d="M20 6 9 17l-5-5" />,
  sparkles: <><path d="m12 3 1.9 4.6L18.5 9l-4.6 1.9L12 15.5l-1.9-4.6L5.5 9l4.6-1.4z" /><path d="M18 15l.9 2.1 2.1.9-2.1.9L18 21l-.9-2.1-2.1-.9 2.1-.9z" /></>,
  cap: <><path d="M22 9 12 4 2 9l10 5 10-5z" /><path d="M6 11v5c0 1.7 2.7 3 6 3s6-1.3 6-3v-5M22 9v6" /></>,
  cloud: <path d="M17.5 19a4.5 4.5 0 0 0 .5-9 6 6 0 0 0-11.6 1.5A4 4 0 0 0 7 19z" />,
  users: <><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8" /></>,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  folder: <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />,
  external: <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14 21 3" />,
  sort: <path d="M11 5h10M11 9h7M11 13h4M3 17l3 3 3-3M6 18V4" />,
  replace: <><path d="M14 4h5v5M19 4l-6 6" /><path d="M10 20H5v-5M5 20l6-6" /><path d="M4 9a7 7 0 0 1 12-3M20 15a7 7 0 0 1-12 3" /></>,
  grid: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></>,
  present: <><rect x="2" y="3" width="20" height="13" rx="2" /><path d="M12 16v5M8 21h8M7 8l3 3 5-5" /></>,
  menu: <path d="M3 6h18M3 12h18M3 18h18" />,
  settings: <><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.6-1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.6 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></>,
  superscript: <><path d="M4 18V7h4a3 3 0 0 1 0 6H4" /><path d="M14 7h5v4h-5zM19 15h-4v-2a2 2 0 0 1 4 0v2z" /></>,
  subscript: <><path d="M4 16V5h4a3 3 0 0 1 0 6H4" /><path d="M19 9h-4v2a2 2 0 0 0 4 0V9zM14 17h5v2h-5z" /></>,
  indent: <path d="M3 6h18M10 12h11M10 18h11M3 9l3 3-3 3" />,
  outdent: <path d="M3 6h18M10 12h11M10 18h11M6 9l-3 3 3 3" />,
  highlight: <path d="m9 11-6 6v3h9l3-3M14 4l6 6-7 7-6-6z" />,
  pageBreak: <><path d="M4 4h16M4 20h16M6 10h12M6 14h12" strokeDasharray="2 3" /></>,
  template: <><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M3 9h18M9 21V9" /></>,
  outline: <><path d="M4 6h16M8 12h12M8 18h9" /><circle cx="4.5" cy="12" r=".6" /><circle cx="4.5" cy="18" r=".6" /></>,
  justify: <path d="M3 6h18M3 12h18M3 18h18" />,
  rowAdd: <><rect x="3" y="4" width="18" height="6" rx="1" /><rect x="3" y="14" width="18" height="6" rx="1" /><path d="M12 10v4M10 12h4" /></>,
  colAdd: <><rect x="3" y="3" width="6" height="18" rx="1" /><rect x="15" y="3" width="6" height="18" rx="1" /><path d="M12 8v8M8 12h8" /></>,
  merge: <><rect x="3" y="5" width="18" height="14" rx="1" /><path d="M12 5v14M8 12h8" /></>,
  headerFooter: <><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M3 8h18M3 16h18" /></>,
  lineSpacing: <><path d="M4 6h16M4 12h16M4 18h16" /><path d="M2 9l-1 1 1 1M2 15l-1 1 1 1" /></>,
}

const FILLED: IconName[] = ['star']

export function Icon({
  name,
  size = 16,
  className,
  strokeWidth = 1.75,
}: {
  name: IconName
  size?: number
  className?: string
  strokeWidth?: number
}) {
  const filled = FILLED.includes(name)
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {P[name]}
    </svg>
  )
}

export type { IconName }
