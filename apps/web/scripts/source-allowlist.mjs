// Exceptions to the source checks (check-source.mjs): none since the refactor (openspec refactor-architecture, 4.1).
// A real exception goes here with its reason, and the file that holds it; a number is how many occurrences the file
// may keep (it may only go down).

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
