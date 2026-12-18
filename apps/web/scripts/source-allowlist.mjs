// Exceptions to the source checks (check-source.mjs), openspec refactor-architecture.
// A real exception goes here with its reason, in one line, and the file that holds it; a number is how many
// occurrences the file may keep (it may only go down). An exception that matches nothing any more fails the check:
// remove it. The component library's guardrails (check 10, library-rules.mjs) are strict: the lists from RESTYLE on
// name each exception (a selector, a class, an export…) with its reason.

/** innerHTML / insertAdjacentHTML / dangerouslySetInnerHTML: HTML built as text. */
export const HTML = {
  'testing/outline.ts': [
    1,
    'a test helper that reads markup written by hand as the DOM reads it, to compare it with what React renders',
  ],
};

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

/** A feature that imports a file inside a sub-folder of another feature (check 18, feature-imports.mjs): { 'features/a':
 *  { 'features/b/sub': why } }, one line per pair; a pair no import uses any more fails. */
export const CROSS_IMPORTS = {
  'features/apps': {
    'features/draw/app': "the apps' registry loads the Dessin app (a lazy chunk); it has no top-level entry",
  },
  'features/chat': {
    'features/pickers/emoji':
      "the field's and the reactions' emoji picker: a window the chat reuses, with no entry file",
    'features/pickers/gifs':
      "the field's GIF picker, the favourites' star and the server's GIFs: windows with no entry file",
  },
  'features/credit': {
    'features/chat/messages':
      'declares its line of the chat by registerChatLine (messages/lines.ts), the registry has no entry file',
  },
  'features/poll': {
    'features/chat/messages':
      'declares its line of the chat by registerChatLine (messages/lines.ts), the registry has no entry file',
    'features/pickers/emoji': "the poll composer's emoji picker: a window with no entry file",
    'features/pickers/gifs': "the poll composer's GIF picker and the GIF model of a choice: no entry file",
  },
  'features/proposals': {
    'features/chat/messages':
      'declares its line of the chat by registerChatLine (messages/lines.ts), the registry has no entry file',
  },
  'features/richtext': {
    'features/draw/app':
      '« Modifier dans Dessin » opens the Dessin app with a request (draw/app/request.ts): no entry file',
    'features/pickers/emoji': "the document editor's emoji picker: a window with no entry file",
    'features/pickers/gifs': "the document editor's GIF picker: a window with no entry file",
  },
  'features/viewer': {
    'features/draw/app':
      '« Modifier dans Dessin » opens the Dessin app with a request (draw/app/request.ts): no entry file',
  },
  'features/vote': {
    'features/chat/messages':
      'declares its line of the chat by registerChatLine (messages/lines.ts), the registry has no entry file',
  },
};

/** document.createElement, createRoot( or new DOMParser outside React's views: { 'file' or 'dir/': why }. */
export const DOM_BUILD = {
  'testing/outline.ts':
    'the test helper that reads markup written by hand: a detached element it is parsed into, never rendered',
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
    'body.room-blocked .drawer-left': 'a blocked room shows no players: the left drawer is hidden whole',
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
  'features/chat/chat.css': {
    '.react-bar button':
      "the reaction bar's emoji buttons: bare buttons with no look of the library's, sized and tinted here",
    '.react-bar button:hover': 'the same buttons, hovered',
    '.react-bar button:focus-visible': 'the same buttons, focused',
  },
  'features/decks/decks.css': {
    '.dk-item.is-held { z-index: var(--dk-z-held) !important }':
      'a card held by the drag: its depth beats the one the Tilt writes inline while it leans',
    '.is-slots .dk-item:hover { z-index: var(--dk-z-hover) !important }':
      'a card hovered: its depth beats the one the Tilt writes inline',
  },
  'features/draw/editor/editor.css': {
    ".draw-option input[type='range']": "an option's slider (the Dessin's own Range look: the thumb and the track)",
  },
  'features/draw/editor/overlay/compact.css': {
    ".draw-editor.is-narrow .draw-option input[type='range']": 'the same slider, in the narrow editor',
    ".draw-editor.is-narrow .draw-options-panel input[type='range']": 'the same slider, in the options panel',
  },
  'features/poll/answer.css': {
    '.poll-free { font-size: var(--text-lg) !important }': "the free answer's field: its size beats the field's own",
  },
  'features/poll/poll.css': {
    '.choice-stickers { align-items: stretch !important }':
      "a choice's stickers panel: its column beats the choice row's alignment",
    '.choice-stickers { gap: var(--space-3) !important }': "a choice's stickers panel: its gap beats the choice row's",
    '.poll-inputs input': "the poll composer's fields share the row's width",
  },
  'features/richtext/editor/table-edit.css': {
    '.rt-stepper-row input': "the table editor's number fields (rows, columns) sit in their stepper's row",
  },
  'features/rooms/rooms.css': {
    '.room-note { color: var(--text) !important }':
      "the room page's note reads as plain text: it beats the Note's muted colour",
    ".room-row input[type='checkbox']": "a room's Checkbox is 16 px, aligned with the row's text",
  },
  'features/stickers/stickers.css': {
    '.lib-name-input input': "a sticker's name field is in monospace, as its name is shown",
  },
  'features/wheel/wheel.css': {
    '.wheel-items .icon-btn.sm':
      "a proposition's ✕ 22 px wide (26 high) so that its row fits: under the 24 px target, widened by a visible change",
  },
};

/** A class a feature's component sets but only another feature's stylesheet styles, or a feature's stylesheet that
 *  styles a class only another part of the app sets: { component or stylesheet: { class: why } }. */
export const CROSS_FEATURE = {
  'features/apps/launcher.css': {
    'room-stage': "the launcher's page takes the room's stage (app/Stage.tsx) while it is open",
  },
  'features/chat/stage.css': {
    'chat-stage': "the chat as the room's stage: the shell mounts it in its own box (app/Stage.tsx)",
  },
};

/** A gap, padding, margin, radius, text size, z-index or shadow written by hand: { stylesheet: { 'prop: value': why } }. */
export const LAYOUT_VALUES = {};

/** An export of design/index.ts the ?kit page does not show: { export: why }. */
export const NO_KIT = {
  escapeTaken:
    'a function, no view: the book studio’s drawer of properties, which reads Escape first, leaves it to a piece open over it (tested)',
  useCopy: 'a hook, no view: the key badge and the code box show its answer (tested)',
  useDismiss: 'a hook, no view: Popover, Menu and a Poll choice’s stickers close with it (tested)',
  revealIn:
    'a function, no view: the book studio’s strip of pages and its frieze of sounds keep the page open in view with it, nothing else scrolled (tested)',
  useEscape:
    'a hook, no view: every layered piece closes with it, and the Launcher (tested: the piece opened last takes Escape)',
  useKeyed: 'a hook, no view: the card table’s choices that hold for a turn (my cards, a bid, my chips) (tested)',
  useLongPress:
    'a hook, no view: the long press of Dessin’s « ‹ Précédent » / « Suivant › », which goes to an end (tested)',
  useMedia: 'a hook, no view: the Marquee stands still with it, the Paquets de cartes narrow (tested)',
  useNow: 'a hook, no view: the clock under Countdown and Elapsed, which the ?kit page shows (tested)',
  toolbarRows:
    'a function, no view: the rows of a Toolbar that wraps, which the ?kit page shows; Dessin’s tool column measures its room with it (tested)',
};

/** An export of design/index.ts no test of design/ uses: { export: why }. */
export const NO_TEST = {};

/** An export of design/index.ts that neither a file of the app imports (outside design/ and ?kit) nor a piece that is used renders: { export: why }. */
export const UNUSED = {};

/** The browser's confirm() / alert() / prompt(): { file: why }. */
export const NATIVE_DIALOGS = {};

/** `as CSSProperties` outside design/: { file: why }. */
export const STYLE_CASTS = {};

/** A dropped file read by hand (`dataTransfer.files`, `types.includes('Files')`) instead of useFileDrop: { file: why }. */
export const RAW_DROP = {
  'features/poll/compose/PollComposer.tsx':
    'a file dropped on the composer is refused (the drop is swallowed so the browser does not open it): nothing is read',
};

/** A list whose marks are taken off by hand (`list-style: none`) instead of a Stack or a List: { stylesheet: { selector: why } }. */
const GRID = 'a grid of items (columns of its own), which a Stack, a column or a row, does not draw';
export const RAW_LIST = {
  'app/settings.css': {
    '.ro-settings': 'one framed block of rows with its own border and background, not a column of items',
  },
  'features/activity-picker/activity-picker.css': {
    '.act-grid': `${GRID}: the activities' tiles`,
    '.act-formats': `${GRID}: the games' cards and their numbers of players, two columns`,
  },
  'features/apps/launcher.css': { '.launcher-grid': `${GRID}: the apps' tiles` },
  'features/book/book-home.css': { '.mph-books': `${GRID}: the books' cards` },
  'features/browser/browser.css': {
    '.browser-suggest': 'a dropdown under the address field, placed and framed by its own rules (no gap, no column)',
  },
  'features/cards/cards.css': {
    '.cg-seats': 'a wrapping row whose row gap and column gap differ, which a Stack has one gap for',
  },
  'features/cards/holdem/controls.css': {
    '.hd-ranks': 'a block list of numbered rows (a counter), not a flex column',
  },
  'features/chat/chat.css': {
    '.chat':
      "the view of the chat's ScrollArea (`viewClassName`): the library draws that element, the class lays it out",
  },
  'features/credit/credit.css': {
    '.credit-list': "the view of the credit window's ScrollArea (`viewClassName`): the library draws that element",
  },
  'features/draw/app/draw-home.css': { '.dw-projects': `${GRID}: the projects' cards` },
  'features/poll/answer.css': {
    '.poll-cards': 'a wrapping row whose row gap and column gap differ, which a Stack has one gap for',
  },
  'features/richtext/view/doc.css': {
    '.rt-tasks': "a document's task list: its items keep their block layout and indent",
  },
  'features/sound/sound.css': {
    '.snd-src-list': 'a block list of rows, no gap: a flex column would change how its rows stack',
  },
};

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

/** A class a stylesheet selects that no source writes (check 19, orphan-classes.mjs): { stylesheet: { class: why } }. */
export const ORPHAN_CLASSES = {
  'features/book/preview/preview.css': {
    'mph-sound-icon': "the speaker of the reader's sound control, built by @slopesque/book-reader (mountSoundControl)",
  },
  'features/cards/coinche/coinche.css': {
    t1: "a watcher's view of the second team, built as `t${team}` (model.ts seatTeam): a prefix without a dash",
  },
  'features/richtext/editor/table-edit.css': {
    selectedCell: 'the cells of a table selection, marked by the table plugin of ProseMirror (Tiptap), not by our code',
  },
};

/** A block of 4 declarations or more repeated in another stylesheet: { stylesheet: { selector: why } }. */
const COVER = 'a picture that covers its frame (the same four declarations, on its own element)';
const CENTRED_COLUMN = "a centred column with a one-step gap (a Stack's layout) on an element a Stack cannot be";
export const DUPLICATE_BLOCKS = {
  'features/cards/faces.css': { '.cg-trick-card': `${CENTRED_COLUMN}: a card of a trick and its small caption` },
  'features/credit/credit.css': { '.credit': `${CENTRED_COLUMN}: the chat's line, an li the chat registry draws` },
  'design/primitives/avatar.css': { '.avatar img': `${COVER}: an avatar's photo` },
  'features/poll/answer.css': { '.bar-pic .choice-img': `${COVER}: a choice's picture in the results` },
  'fx/fx.css': { '.fx-avatar img': `${COVER}: an effect's flying avatar, built outside React` },
};
