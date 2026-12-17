// A book's text in its box (openspec: add-book-app, « Boîte d'écriture »): « Accepter la taille réduite » — the size
// the fitting draws each run at made its own (its size, or the document's — a heading's factor applied —, times the
// fitting's scale, rounded down to the half point, never under the dialect's least: the text still holds, the fitting
// then 1), one step of the box's history.
import type { Editor } from '@tiptap/core';
import type { Node as PmNode } from '@tiptap/pm/model';
import { BOOK_DOC_LIMITS, BOOK_HEADING_SCALE } from '@slopesque/shared';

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
    const size = Math.max(BOOK_DOC_LIMITS.size.min, Math.floor(drawn * 2) / 2);
    tr.addMark(pos, pos + node.nodeSize, type.create({ ...mark?.attrs, size }));
    return false;
  });
  if (!tr.docChanged) return false;
  editor.view.dispatch(tr);
  return true;
}
