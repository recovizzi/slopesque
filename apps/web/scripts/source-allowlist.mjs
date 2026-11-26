// Exceptions to the source checks (check-source.mjs): none since the refactor (openspec refactor-architecture, 4.1).
// A real exception goes here with its reason, and the file that holds it; a number is how many occurrences the file
// may keep (it may only go down).

/** innerHTML / insertAdjacentHTML / dangerouslySetInnerHTML: HTML built as text. */
export const HTML = {
};

/** Source files over 300 lines without a `size-exception:` comment in their first lines. */
export const SIZE = {
};

/** Colour literals in .ts/.tsx: [how many the file may keep, why]. Canvas colours live in fx/palette.ts. */
export const COLOURS_TS = {
  'fx/palette.ts': [Infinity, 'the effects draw on a canvas, which cannot read a CSS custom property: their colours are named here'],
  'design/kit/KitDisplay.tsx': [1, 'dev-only ?kit page: the SVG data-URL picture cannot read a CSS custom property'],
};

/** Components that import a stylesheet themselves instead of app/styles.ts. */
export const CSS_IMPORTS = {
  'design/kit/Kit.tsx': 'the ?kit page is dev only: its sheet is loaded by a dynamic import, kept out of the build',
};

/** <button>, <input>, <select>, <textarea> or a library class (`btn`…) written by hand outside design/: [count, why]. */
export const CONTROLS = {
};
