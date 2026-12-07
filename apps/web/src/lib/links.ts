// What the chat does of a link's click: only a plain click is its own (the links themselves are found by the engines'
// findLinks, which the server also reads for the preview).

/** A plain click (left button, no modifier): the chat's own to handle; the others stay the browser's (a new tab). */
export const isPlainClick = (e: {
  button: number;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
}) => e.button === 0 && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey;
