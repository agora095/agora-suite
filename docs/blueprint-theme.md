# Agora Blueprint — UI system

The portal and Agora Office share one visual system so the suite feels like a
single product rather than a collection of templates.

## Direction

- **Base:** warm paper (`#f2efe6`), off-white surfaces, deep blue-black ink.
- **Signal:** cobalt (`#1d4f91`) for primary actions, focus and active states;
  muted gold and clay only for secondary categories and notes.
- **Type:** `Archivo` for display and headings, `IBM Plex Sans` for interface
  text, `IBM Plex Mono` for metadata, counts and codes.
- **Shape:** one controlled radius scale — 10–12px for cards, 6–8px for buttons
  and inputs, 4px or less for document pages and slide thumbnails.
- **Surfaces:** flat fills and crisp 1px rules. No decorative gradients, blobs,
  glass blur or lifted-card shadows.
- **Voice:** sentence case everywhere; no tracked uppercase eyebrows or
  middle-dot metadata strings.

## Where it lives

- Portal tokens and font wiring: `frontend/web/app/globals.css`,
  `frontend/web/app/layout.tsx`.
- Portal theme layer: `frontend/web/app/blueprint.css`.
- Office tokens and theme layer: `frontend/office/src/blueprint.css` (imported
  after `index.css` in `frontend/office/src/main.tsx`).
- Shared components restyled to tokens: `frontend/web/components/ui/core.tsx`,
  `frontend/web/components/layout/sidebar.tsx`,
  `frontend/web/components/layout/wordmark.tsx`.

## Rules for new UI

1. Use existing tokens (`--bg`, `--surface`, `--ink`, `--accent`, `--line`)
   instead of new hex values.
2. New panels use 8–12px radii and borders rather than shadows.
3. Headings use `font-display` / `var(--display)`; numbers and labels use the
   mono face sparingly.
4. Do not add tracked uppercase eyebrow labels, decorative blobs, pastel
   initials circles or gradient washes.
5. Keep mobile behaviour from `playtest-mobile.cjs` intact: compact topbars,
   swipeable toolbar rows, full-width document pages, bottom filmstrip and
   bottom-sheet inspector.
