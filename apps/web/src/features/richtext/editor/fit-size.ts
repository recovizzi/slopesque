// A book's text in its box (openspec: add-book-app, « Boîte d'écriture »): « Appliquer la taille » — the size the
// fitting draws each run at made its own (its size, or the document's — a heading's factor applied —, times the
// fitting's scale, rounded down to a tenth of a point, never under the dialect's least: the text still holds, the
// fitting then 1), one step of the box's history —; and a box just drawn starting in a given style (`startIn`: the
// marks a run typed into the empty text gets, kept while it stays empty; its line's alignment is in the document).
import type { Editor } from '@tiptap/core';
import type { Mark, Node as PmNode } from '@tiptap/pm/model';
import { BOOK_DOC_LIMITS, BOOK_HEADING_SCALE, type FontRef } from '@slopesque/shared';

/** The size a run says none of is drawn at, in its line (`base`: the document's). */
function natural(parent: PmNode | null, base: number): number {
  const level: unknown = parent?.type.name === 'heading' ? parent.attrs.level : null;
  return level === 1 || level === 2 ? base * BOOK_HEADING_SCALE[level] : base;
}

/** Every run at the size it is drawn at, at the fitting's `scale` (one step); false when it holds already. */
export function keepFittedSizes(editor: Editor, scale: number, base: number): boolean {
  if (!(scale > 0 && scale < 1)) return false;
  const { state } = editor;
  const type = state.schema.marks.textStyle;
  if (!type) return false;
  const tr = state.tr;
  state.doc.descendants((node, pos, parent) => {
    if (!node.isText) return true;
    const mark = node.marks.find(m => m.type === type);
    const own: unknown = mark?.attrs.size;
    const drawn = (typeof own === 'number' ? own : natural(parent, base)) * scale;
    const size = Math.max(BOOK_DOC_LIMITS.size.min, Math.floor(drawn * 10) / 10);
    tr.addMark(pos, pos + node.nodeSize, type.create({ ...mark?.attrs, size }));
    return false;
  });
  if (!tr.docChanged) return false;
  editor.view.dispatch(tr);
  return true;
}

/** The style a new text starts in: its font, size (points), colour, bold and italic. */
export interface StartStyle {
  font: FontRef;
  size: number;
  color: string;
  bold: boolean;
  italic: boolean;
}

/** The marks of that style, in this editor's schema. */
function startMarks(editor: Editor, s: StartStyle): Mark[] {
  const { marks } = editor.schema;
  return [
    ...(s.bold && marks.bold ? [marks.bold.create()] : []),
    ...(s.italic && marks.italic ? [marks.italic.create()] : []),
    ...(marks.textStyle ? [marks.textStyle.create({ color: s.color, font: s.font, size: s.size })] : []),
  ];
}

/** While the text is empty, what is typed takes `style` (the caret's stored marks, set again after any change that
 *  drops them: a click, a key); the returned function stops it. */
export function startIn(editor: Editor, style: StartStyle): () => void {
  const seed = () => {
    if (editor.isDestroyed || !editor.isEmpty || editor.state.storedMarks) return;
    editor.view.dispatch(editor.state.tr.setStoredMarks(startMarks(editor, style)));
  };
  seed();
  editor.on('transaction', seed);
  return () => void editor.off('transaction', seed);
}
