// The chat's field in the component tests (openspec add-stickers-app, design 13): a RichInput, a contenteditable read
// as its value — its text, a picture as the text it stands for (`data-text`) — and its caret put by the DOM.
import { act, screen } from '@testing-library/react';

/** The chat's field (its accessible name, « Message »). */
export const chatField = () => screen.getByRole('textbox', { name: 'Message' });

/** The field's value, as it would be sent. */
export const valueOf = (el: HTMLElement) =>
  [...el.childNodes]
    .map(n => (n.nodeType === Node.TEXT_NODE ? (n.nodeValue ?? '') : ((n as HTMLElement).dataset.text ?? '')))
    .join('');

/** The caret put at `offset` of the field's text (a field of text only, in one text node). */
export function caretAt(el: HTMLElement, offset: number) {
  act(() => {
    el.focus();
    const r = document.createRange();
    r.setStart(el.firstChild ?? el, offset);
    getSelection()!.removeAllRanges();
    getSelection()!.addRange(r);
  });
}

/** Where the caret is in the field's text (a field of text only). */
export function caretOf(el: HTMLElement) {
  const sel = getSelection()!,
    r = document.createRange();
  r.setStart(el, 0);
  r.setEnd(sel.focusNode!, sel.focusOffset);
  return r.toString().length;
}
