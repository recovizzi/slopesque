// Whether a key event comes from a place that keeps it for itself, so that a shortcut of the page lets it be.
//   takesKeys  a form control or a text being written (an input of any type, a text area, a list, a contentEditable):
//              its arrows, PageUp / PageDown, its « / » and its paste are its own
//   typesText  a place that types text (a text field, a text area, a contentEditable; not a slider, a box, a radio or
//              a button): its Ctrl+Z is its own

const CONTROLS = ['INPUT', 'TEXTAREA', 'SELECT'];
/** The inputs that type no text. */
const NO_TEXT = ['range', 'checkbox', 'radio', 'button'];

export const takesKeys = (t: EventTarget | null): boolean =>
  t instanceof HTMLElement && (t.isContentEditable || CONTROLS.includes(t.tagName));

export const typesText = (t: EventTarget | null): boolean =>
  t instanceof HTMLElement &&
  (t.isContentEditable || t.tagName === 'TEXTAREA' || (t instanceof HTMLInputElement && !NO_TEXT.includes(t.type)));
