// Exceptions to the source checks (check-source.mjs), openspec refactor-architecture (4.1, 7.1).
// A real exception goes here with its reason, and the file that holds it; a number is how many occurrences the file
// may keep (it may only go down). The component library's guardrails (check 10) start from generated counts instead:
// scripts/source-ratchet.mjs (`pnpm --filter @slopesque/web ratchet`), which may only go down too.

/** innerHTML / insertAdjacentHTML / dangerouslySetInnerHTML: HTML built as text. */
export const HTML = {};

/** Colour literals in .ts/.tsx: [how many the file may keep, why]. Canvas colours live in fx/palette.ts. */
export const COLOURS_TS = {
  'fx/palette.ts': [
    Infinity,
    'the effects draw on a canvas, which cannot read a CSS custom property: their colours are named here',
  ],
};

/** Components that import a stylesheet themselves instead of app/styles.ts. */
export const CSS_IMPORTS = {};

/** <button>, <input>, <select>, <textarea> or a library class (`btn`…) written by hand outside design/: [count, why]. */
export const CONTROLS = {};

/** document.createElement, createRoot( or new DOMParser outside React's views: { 'file' or 'dir/': why }. */
export const DOM_BUILD = {
  'main.tsx': "the app's root (createRoot): the panel, the install page, the ?kit page",
  'fx/':
    'the effects (fireworks, tomato, hammer…): canvases and pieces drawn over the panel for a moment, outside React',
  'features/cards/cards-anim.ts':
    'cards flying from a hand to the table: copies animated over the layout, then removed',
  'features/cards/holdem/holdem-anim.tsx':
    'chips and cards flying to the pot or a winner: copies (their face rendered by React in their own root) animated over the layout',
  'lib/clipboard.ts': 'the copy fallback without the Clipboard API: a hidden textarea selected for execCommand',
  'lib/light-image.ts': "a screamer's image made lighter (WebP) before it is sent: drawn on a canvas, never shown",
  'features/poll/heatmap.ts': "the gradient's heat map: drawn on a canvas, made into a picture",
  'features/web/integrations.ts':
    'a fetched page parsed (DOMParser) for the names it declares (title, manifest): never shown, scripts never run',
};
