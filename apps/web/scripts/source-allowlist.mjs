// Exceptions to the source checks (check-source.mjs): none since the refactor (openspec refactor-architecture, 4.1).
// A real exception goes here with its reason, and the file that holds it; a number is how many occurrences the file
// may keep (it may only go down).

/** innerHTML / insertAdjacentHTML / dangerouslySetInnerHTML: HTML built as text. */
export const HTML = {
};

/** Source files over 300 lines without a `size-exception:` comment in their first lines. */
export const SIZE = {
};

/** <button>, <input>, <select>, <textarea> or a library class (`btn`…) written by hand outside design/: [count, why]. */
export const CONTROLS = {
};
