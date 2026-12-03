// The chat's field (and the image viewer's reply) is a RichInput, a contenteditable (openspec add-stickers-app,
// design 13): found by `[data-name="text"]`, read here as an input's value — its text, a picture as the text it stands
// for (`data-text`) — with its caret as an offset of that text, as the component itself reads them.

/** In the page: the value of the field `e` and its caret (null when the selection is elsewhere), whether it has the
 *  focus. Self-contained (Playwright sends its source). */
function stateOf(e) {
  const text = n =>
    n.nodeType === 3
      ? n.nodeValue.replace(/\u00a0/g, ' ')
      : (n.getAttribute?.('data-text') ?? [...n.childNodes].map(text).join(''));
  const sel = e.ownerDocument.getSelection();
  let caret = null;
  if (sel?.rangeCount && e.contains(sel.focusNode)) {
    const r = e.ownerDocument.createRange();
    r.setStart(e, 0);
    r.setEnd(sel.focusNode, sel.focusOffset);
    caret = text(r.cloneContents()).length;
  }
  return { value: text(e), caret, focused: e.ownerDocument.activeElement === e };
}

/** The field's value (as it would be sent). */
export const fieldValue = async field => (await field.evaluate(stateOf)).value;

/** The field's value, its caret and its focus, once the frame where the composer puts the caret back has run. */
export async function fieldState(field) {
  await field.evaluate(() => new Promise(r => requestAnimationFrame(r)));
  return field.evaluate(stateOf);
}
