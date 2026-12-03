// The content of RichInput's contenteditable (openspec add-stickers-app, design 13), written and read here by hand:
// the browser edits it while the player types, so React does not own it. The field's value is a text; a picture
// stands for a piece of it (`.rich-input-pic`, an <img> whose `data-text` is the text it replaces), and a position in
// the value counts a picture as the length of that text. Only text nodes and pictures are written, the picture's
// address set as a property: never HTML.

/** A piece of the value shown as a picture: `text.slice(at, at + len)`, shown as `src`. */
export interface RichPicture {
  at: number;
  len: number;
  src: string;
}

type Piece = { text: string; src?: string };
type Point = [Node, number];

const PIC = 'rich-input-pic';
const TEXT_NODE = 3,
  ELEMENT_NODE = 1;

/** A single line: a line break typed or pasted becomes a space, a no-break space (the browser's, at a line's end) a
 *  space. */
export const oneLine = (s: string) => s.replace(/\r\n|[\r\n\u00a0]/g, ' ');

/** The text a node stands for: a text node's, a picture's `data-text`, else its children's (a <br>: none). */
export function textOf(node: Node): string {
  if (node.nodeType === TEXT_NODE) return oneLine(node.nodeValue ?? '');
  const own = node.nodeType === ELEMENT_NODE ? (node as Element).getAttribute('data-text') : null;
  if (own !== null) return own;
  let s = '';
  for (const c of node.childNodes) s += textOf(c);
  return s;
}

/** The value cut into text and pictures (the pictures in order, inside the text, not overlapping). */
export function piecesOf(text: string, pictures: readonly RichPicture[]): Piece[] {
  const out: Piece[] = [];
  let at = 0;
  for (const p of [...pictures].sort((a, b) => a.at - b.at)) {
    if (p.at < at || p.len <= 0 || p.at + p.len > text.length) continue;
    if (p.at > at) out.push({ text: text.slice(at, p.at) });
    out.push({ text: text.slice(p.at, p.at + p.len), src: p.src });
    at = p.at + p.len;
  }
  if (at < text.length) out.push({ text: text.slice(at) });
  return out;
}

/** The field shows `pieces` as they are: only text nodes (one after the other count as one) and pictures. */
export function shows(root: HTMLElement, pieces: Piece[]): boolean {
  const seen: Piece[] = [];
  for (const n of root.childNodes) {
    const last = seen.at(-1);
    if (n.nodeType === TEXT_NODE) {
      const t = oneLine(n.nodeValue ?? '');
      if (!t) continue;
      if (last && last.src === undefined) last.text += t;
      else seen.push({ text: t });
    } else if (n instanceof HTMLImageElement && n.classList.contains(PIC)) {
      seen.push({ text: n.dataset.text ?? '', src: n.getAttribute('src') ?? '' });
    } else return false; // anything else (a <br>, a <div> of the browser): written again
  }
  return seen.length === pieces.length && seen.every((s, i) => s.text === pieces[i]!.text && s.src === pieces[i]!.src);
}

/** The field's content written again: its text nodes and pictures. */
export function paint(root: HTMLElement, pieces: Piece[]) {
  const doc = root.ownerDocument;
  root.replaceChildren(
    ...pieces.map(p => {
      if (p.src === undefined) return doc.createTextNode(p.text);
      const img = document.createElement('img');
      img.className = PIC;
      img.src = p.src;
      img.alt = p.text;
      img.title = p.text;
      img.dataset.text = p.text;
      img.draggable = false;
      return img;
    }),
  );
}

/** The value's offset of a point of the DOM inside `root`. */
export function offsetAt(root: HTMLElement, node: Node, offset: number): number {
  const r = root.ownerDocument.createRange();
  r.setStart(root, 0);
  r.setEnd(node, offset);
  return textOf(r.cloneContents()).length;
}

/** The point of the DOM at the value's `offset`: in a text node when it can (the caret types there), else between two
 *  children; never inside a picture (an offset that falls in one goes after it). */
export function pointAt(root: HTMLElement, offset: number): Point {
  let acc = 0;
  const kids = [...root.childNodes];
  for (let i = 0; i < kids.length; i++) {
    const n = kids[i]!,
      len = textOf(n).length;
    if (n.nodeType === TEXT_NODE) {
      if (offset <= acc + len) return [n, Math.max(0, offset - acc)];
    } else if (offset <= acc) return [root, i];
    else if (offset < acc + len) return [root, i + 1];
    acc += len;
  }
  return [root, kids.length];
}

/** The selection inside `root`, as offsets of the value (start ≤ end), or null when it is elsewhere. */
export function selectionIn(root: HTMLElement): [number, number] | null {
  const sel = root.ownerDocument.getSelection();
  if (!sel?.rangeCount) return null;
  const r = sel.getRangeAt(0);
  if (!root.contains(r.startContainer) || !root.contains(r.endContainer)) return null;
  return [offsetAt(root, r.startContainer, r.startOffset), offsetAt(root, r.endContainer, r.endOffset)];
}

/** The selection put on the value's `start` → `end`. */
export function select(root: HTMLElement, start: number, end = start) {
  const sel = root.ownerDocument.getSelection();
  if (!sel) return;
  const r = root.ownerDocument.createRange();
  r.setStart(...pointAt(root, start));
  r.setEnd(...pointAt(root, Math.max(start, end)));
  sel.removeAllRanges();
  sel.addRange(r);
}

/** The point under (x, y) of the page, or null (a browser without either API). */
export function pointFrom(doc: Document, x: number, y: number): Point | null {
  const p = doc.caretPositionFromPoint?.(x, y);
  if (p) return [p.offsetNode, p.offset];
  const r = (doc as { caretRangeFromPoint?: (x: number, y: number) => Range | null }).caretRangeFromPoint?.(x, y);
  return r ? [r.startContainer, r.startOffset] : null;
}

/** Where the restored text `to` differs from `from` ends (the caret after an undo or a redo). */
export function changeEnd(from: string, to: string) {
  let s = 0;
  const most = Math.min(from.length, to.length);
  while (s < most && from[from.length - 1 - s] === to[to.length - 1 - s]) s++;
  let p = 0;
  while (p < most - s && from[p] === to[p]) p++;
  return Math.max(p, to.length - s);
}
