// Exceptions to the source checks (check-source.mjs), openspec refactor-architecture (4.1, 7.1, 9.18).
// A real exception goes here with its reason, in one line, and the file that holds it; a number is how many
// occurrences the file may keep (it may only go down). An exception that matches nothing any more fails the check:
// remove it. The component library's guardrails (check 10, library-rules.mjs) are strict: the lists from RESTYLE on
// name each exception (a selector, a class, an export…) with its reason.

/** innerHTML / insertAdjacentHTML / dangerouslySetInnerHTML: HTML built as text. */
export const HTML = {};

/** Colour literals in .ts/.tsx: [how many the file may keep, why]. Canvas colours live in fx/palette.ts. */
export const COLOURS_TS = {
  'fx/palette.ts': [
    Infinity,
    'the effects draw on a canvas, which cannot read a CSS custom property: their colours are named here',
  ],
  'app/kit/composites/ColorPicker.tsx': [
    3,
    "the ?kit page's colour pickers start on a code: the value a picker is given",
  ],
};

/** Components that import a stylesheet themselves instead of app/styles.ts. */
export const CSS_IMPORTS = {};

/** <button>, <input>, <select>, <textarea> or a library class (`btn`…) written by hand outside design/: [count, why]. */
export const CONTROLS = {};

/** document.createElement, createRoot( or new DOMParser outside React's views: { 'file' or 'dir/': why }. */
/** A file outside features/apps/ and app/ that imports an inner file of the applications mode (check 13): { file: why }. */
export const APPS_INNER = {
  'features/draw/app/DrawApp.tsx': "reads the apps' scope from the store: moves to apps/api with the Dessin package",
  'features/draw/app/DrawProjects.tsx':
    'reads whether the app is shown from the store: moves to apps/api with the Dessin package',
  'features/draw/app/DrawProjects.test.tsx': 'resets the store by hand: moves to apps/testing with the Dessin package',
};

export const DOM_BUILD = {
  'main.tsx': "the app's root (createRoot): the panel, the install page, the ?kit page",
  'fx/':
    'the effects (fireworks, tomato, hammer…): canvases and pieces drawn over the panel for a moment, outside React',
  'features/cards/cards-anim.ts':
    'cards flying from a hand to the table: copies animated over the layout, then removed',
  'features/cards/holdem/holdem-anim.tsx':
    'chips and cards flying to the pot or a winner: copies (their face rendered by React in their own root) animated over the layout',
  'lib/clipboard.ts': 'the copy fallback without the Clipboard API: a hidden textarea selected for execCommand',
  'features/chat/composer/light-image.ts':
    "a screamer's image made lighter (WebP) before it is sent: drawn on a canvas, never shown",
  'features/poll/heatmap.ts': "the gradient's heat map: drawn on a canvas, made into a picture",
  'features/chat/video/dock.ts':
    "the chat's YouTube player's block: moved (moveBefore) between its message and a park, so React must never own it — the frame rendered into it by a portal",
  'design/composites/rich-input-dom.ts':
    "RichInput's pictures: a contenteditable's content is the browser's while the player types, React cannot reconcile it (an <img>, its address a property)",
};

// ---- the component library's guardrails (check 10: library-rules.mjs, library-check.mjs)

/** A root class of the library styled outside design/: { stylesheet: { selector: why } }. */
export const RESTYLE = {
  'app/shell.css': {
    'body.room-blocked .stage-grid': 'a blocked room shows no activity: the stage layout is hidden whole',
    'body.room-blocked .drawer-left': 'a blocked room shows no players: the left drawer is hidden whole',
  },
  'features/cards/cards.css': {
    '.activity-cards .room-stage .stage-grid': 'the card table replaces the game area: the stage layout is hidden',
  },
  'features/chat/stage.css': {
    '.activity-chat .room-stage .stage-grid': 'the chat replaces the game area: the stage layout is hidden',
  },
  'features/draw/app/export/export.css': {
    '.dw-export .modal-body':
      "the export window's body is a column that does not scroll: its preview stays put, only the cards inside scroll",
  },
  'features/draw/editor/layers/layers.css': {
    '.draw-layer.sort-held':
      "the held row keeps the layer's glass tint, above the hover and selected tints (a custom property would lose to `.draw-layer:hover`)",
  },
  'app/kit/kit.css': {
    '.kit-drop-on > .drop-hint':
      "the ?kit page shows DropZone's hint as it looks while a file is dragged over (a capture drags nothing)",
  },
  'features/wheel/wheel.css': {
    '.wheel-items .icon-btn.sm':
      "a proposition's ✕ 22 px wide (26 high) so that its row fits: under the 24 px target, widened by a visible change",
  },
};

/** A class a feature's component sets but only another feature's stylesheet styles: { component: { class: why } }. */
export const CROSS_FEATURE = {};

/** A gap, padding, margin, radius, text size, z-index or shadow written by hand: { stylesheet: { 'prop: value': why } }. */
export const LAYOUT_VALUES = {};

/** An export of design/index.ts the ?kit page does not show: { export: why }. */
export const NO_KIT = {
  useDismiss: 'a hook, no view: Popover, Menu and a Poll choice’s stickers close with it (tested)',
  useEscape:
    'a hook, no view: every layered piece closes with it, and the Launcher (tested: the piece opened last takes Escape)',
  useNow: 'a hook, no view: the clock under Countdown and Elapsed, which the ?kit page shows (tested)',
};

/** An export of design/index.ts no test of design/ uses: { export: why }. */
export const NO_TEST = {};

/** An export of design/index.ts that neither a file of the app imports (outside design/ and ?kit) nor a piece that is used renders: { export: why }. */
export const UNUSED = {};

/** The browser's confirm() / alert() / prompt(): { file: why }. */
export const NATIVE_DIALOGS = {};

/** `as CSSProperties` outside design/: { file: why }. */
export const STYLE_CASTS = {};

/** A zone that scrolls by itself (overflow: auto | scroll) instead of a ScrollArea: { file: { selector: why } }. */
export const RAW_SCROLL = {
  'app/kit/kit.css': {
    'body.kit':
      "the ?kit page, in a tab of its own: the document scrolls (each section's capture scrolls the page to it)",
  },
  'app/shell.css': {
    'body.install': 'the install page, in a tab of its own: the document scrolls (no panel, no element to hold it)',
  },
};

/** A block of 4 declarations or more repeated in another stylesheet: { stylesheet: { selector: why } }. */
const COVER = 'a picture that covers its frame (the same four declarations, on its own element)';
export const DUPLICATE_BLOCKS = {
  'design/primitives/avatar.css': { '.avatar img': `${COVER}: an avatar's photo` },
  'features/poll/answer.css': { '.bar-pic .choice-img': `${COVER}: a choice's picture in the results` },
  'fx/fx.css': { '.fx-avatar img': `${COVER}: an effect's flying avatar, built outside React` },
};
