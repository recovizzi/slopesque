// Alignments in the editor (openspec: add-richtext-app, « Mise en forme et raccourcis », « Tableaux », decision 12): a
// paragraph's and a heading's `align` (class `align-*`; null: left, the default; never taken from a pasted page), set
// on the lines of the selection; in a table, the cells' `align` and `valign` instead — the caret's cell, or every cell
// of a cell selection, a merged cell like any other. Ctrl+Shift+L / E / R; in a book, justified too (Ctrl+Shift+J:
// `justify`, add-book-app F-072).
import { Extension, type Editor } from '@tiptap/core';
import type { ResolvedPos } from '@tiptap/pm/model';
import type { EditorState } from '@tiptap/pm/state';
import { CellSelection } from '@tiptap/pm/tables';
import type { BookAlign, DocAlign, DocVAlign } from '@slopesque/shared';

const LINES = ['paragraph', 'heading'];

/** An alignment attribute: rendered as a class, never parsed from pasted HTML. */
const alignAttr = (prefix: string) => ({
  default: null,
  parseHTML: () => null,
  renderHTML: (attrs: Record<string, unknown>) => {
    const v = attrs[prefix === 'align' ? 'align' : 'valign'];
    return typeof v === 'string' ? { class: `${prefix}-${v}` } : {};
  },
});
export const cellAlignAttrs = { align: alignAttr('align'), valign: alignAttr('valign') };

/** The cell around a position: its position, or null. */
export function cellOf($pos: ResolvedPos): number | null {
  for (let d = $pos.depth; d > 0; d--) {
    const n = $pos.node(d).type.name;
    if (n === 'tableCell' || n === 'tableHeader') return $pos.before(d);
  }
  return null;
}
/** The cell at the caret: its position, or null. */
export const cellPos = (state: EditorState) => cellOf(state.selection.$from);

/** The cells the alignment goes to: those of a cell selection, or the caret's; their positions. */
function targetCells(state: EditorState): number[] {
  const sel = state.selection;
  if (sel instanceof CellSelection) {
    const out: number[] = [];
    sel.forEachCell((_, pos) => out.push(pos));
    return out;
  }
  const at = cellPos(state);
  return at === null ? [] : [at];
}

/** Sets `attrs` on the cells of the selection (or the caret's); false outside a table. */
export function setCells(editor: Editor, attrs: { align?: DocAlign | null; valign?: DocVAlign | null }) {
  const cells = targetCells(editor.state);
  if (!cells.length) return false;
  const tr = editor.state.tr;
  for (const pos of cells) {
    const node = tr.doc.nodeAt(pos);
    if (node) tr.setNodeMarkup(pos, undefined, { ...node.attrs, ...attrs });
  }
  editor.view.dispatch(tr);
  editor.commands.focus();
  return true;
}

/** Aligns the selection's lines, or its cells in a table (left: null, the default; justified: lines only). */
export function setAlign(editor: Editor, align: BookAlign) {
  const v = align === 'left' ? null : align;
  if (v !== 'justify' && setCells(editor, { align: v })) return true;
  return editor
    .chain()
    .focus()
    .command(({ tr, state }) => {
      const { from, to } = state.selection;
      state.doc.nodesBetween(from, to, (node, pos) => {
        if (LINES.includes(node.type.name)) tr.setNodeMarkup(pos, undefined, { ...node.attrs, align: v });
        return !LINES.includes(node.type.name);
      });
      return true;
    })
    .run();
}

/** The alignment at the caret: its cell's in a table, else its line's. */
export function alignAt(state: EditorState): { align: BookAlign; valign: DocVAlign | null } {
  const sel = state.selection;
  const cell = sel instanceof CellSelection ? sel.$headCell.pos : (cellPos(state) ?? undefined);
  const node = cell === undefined ? state.selection.$from.parent : state.doc.nodeAt(cell);
  const a = node?.attrs.align as BookAlign | null | undefined;
  const va = cell === undefined ? null : ((node?.attrs.valign as DocVAlign | null | undefined) ?? 'top');
  return { align: a ?? 'left', valign: va };
}

export const ALIGN_KEYS: Record<BookAlign, string> = {
  left: 'Ctrl+Maj+L',
  center: 'Ctrl+Maj+E',
  right: 'Ctrl+Maj+R',
  justify: 'Ctrl+Maj+J',
};

export const TextAlign = Extension.create<{ justify: boolean }>({
  name: 'rtAlign',
  addOptions: () => ({ justify: false }),
  addGlobalAttributes: () => [{ types: LINES, attributes: { align: alignAttr('align') } }],
  addKeyboardShortcuts() {
    return {
      'Mod-Shift-l': () => setAlign(this.editor, 'left'),
      'Mod-Shift-e': () => setAlign(this.editor, 'center'),
      'Mod-Shift-r': () => setAlign(this.editor, 'right'),
      ...(this.options.justify && { 'Mod-Shift-j': () => setAlign(this.editor, 'justify') }),
    };
  },
});
