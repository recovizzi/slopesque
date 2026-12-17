// The caret of a writing box (openspec: add-book-app, « Boîte d'écriture »): the box is drawn at its page's zoom (a
// CSS scale, often far below 1), and the browser's caret, one of the box's pixels wide, shrank with it to a faint grey
// line. So the box draws its own while the text has the focus and nothing is selected: 2 px wide on the screen
// whatever the zoom, the line's height, in the text's colour at the caret (the run's colour, the one chosen for what
// comes next, else the document's own), blinking — anew at each move —; the browser's own made transparent meanwhile
// (book-text.css). Its place is the browser's caret brought back into the box (caret.ts), measured after each change of
// the editor, each render of the box (its zoom, its look, its place) and each change of the text's size (a font
// loaded, the fitting).
// Three marks at the box's corners (`.rt-caret-at`) say where the box is on the screen.
import type { Editor } from '@tiptap/react';
import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import { caretInBox, type ScreenRect } from './caret';
import { runStyle } from './styles';

/** The caret's width on the screen, in px. */
const CARET_PX = 2;

const pointOf = (el: Element) => {
  const r = el.getBoundingClientRect();
  return { x: r.left, y: r.top };
};

/** The caret's line on the screen: the browser's (a collapsed selection in a text), else the editor's measure. */
function caretRect(editor: Editor): ScreenRect | null {
  const { view } = editor;
  const sel = view.dom.ownerDocument.getSelection();
  const range = sel?.rangeCount ? sel.getRangeAt(0) : null;
  const rect = range?.collapsed && view.dom.contains(range.startContainer) ? range.getClientRects()[0] : undefined;
  if (rect) return rect;
  try {
    return view.coordsAtPos(editor.state.selection.head);
  } catch {
    return null;
  }
}

/** Places the caret (`frame`: the marks and the caret), or hides it. */
function place(editor: Editor, frame: HTMLElement) {
  const [topLeft, topRight, bottomLeft] = [...frame.querySelectorAll('.rt-caret-at')].map(pointOf);
  const caret = frame.querySelector<HTMLElement>('.rt-caret');
  if (!caret || !topLeft || !topRight || !bottomLeft) return;
  const on = !editor.isDestroyed && editor.isFocused && editor.state.selection.empty;
  const r = on ? caretRect(editor) : null;
  const at = r
    ? caretInBox({ topLeft, topRight, bottomLeft, width: frame.offsetWidth, height: frame.offsetHeight }, r, CARET_PX)
    : null;
  if (!at) {
    caret.hidden = true;
    return;
  }
  const s = caret.style;
  const moved = caret.hidden || s.left !== `${at.left}px` || s.top !== `${at.top}px`;
  Object.assign(s, {
    left: `${at.left}px`,
    top: `${at.top}px`,
    width: `${at.width}px`,
    height: `${at.height}px`,
    color: runStyle(editor).color ?? getComputedStyle(editor.view.dom).color,
  });
  caret.hidden = false;
  // a caret that moves shows at once, its blinking started again
  if (moved) for (const a of caret.getAnimations?.() ?? []) a.currentTime = 0;
}

/** The caret drawn in a writing box: the ref of its frame (BoxCaret), placed after each render of the box that calls
 *  it and each change of the editor or of its text's size. */
export function useBoxCaret(editor: Editor) {
  const frame = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    if (frame.current) place(editor, frame.current);
  });
  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    const again = () => place(editor, el);
    const events = ['transaction', 'focus', 'blur'] as const;
    for (const e of events) editor.on(e, again);
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(again);
    if (!editor.isDestroyed) ro?.observe(editor.view.dom);
    const fonts = document.fonts;
    fonts?.addEventListener('loadingdone', again);
    return () => {
      for (const e of events) editor.off(e, again);
      ro?.disconnect();
      fonts?.removeEventListener('loadingdone', again);
    };
  }, [editor]);
  return frame;
}

/** The caret's frame over the box (its marks, the caret), placed by useBoxCaret. */
export function BoxCaret({ ref }: { ref: RefObject<HTMLSpanElement | null> }) {
  return (
    <span ref={ref} className="rt-caret-frame" aria-hidden="true">
      <i className="rt-caret-at" />
      <i className="rt-caret-at is-right" />
      <i className="rt-caret-at is-bottom" />
      <span className="rt-caret" hidden />
    </span>
  );
}
