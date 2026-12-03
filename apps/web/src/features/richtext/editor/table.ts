// The editor's tables (openspec: add-richtext-app, « Tableaux », design decision 11): Tiptap's table (MIT), its cells
// holding lines of text or one media, at the document's root only (its own group), no column resized by hand; its view
// is React's (TableView.tsx: the frame scrolling sideways, its bar, the « + » bands). What a delete would take is tinted
// (`.rt-doomed`, a decoration while « Supprimer la ligne / la colonne » is aimed at); the helpers find the cell at the
// caret, its table, and run a command on a cell (the last column's, the last row's).
import { Extension, type Editor } from '@tiptap/core';
import { Table, TableCell, TableHeader, TableRow } from '@tiptap/extension-table';
import type { Node as PmNode } from '@tiptap/pm/model';
import { Plugin, PluginKey, TextSelection, type EditorState } from '@tiptap/pm/state';
import { CellSelection, TableMap } from '@tiptap/pm/tables';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import { ReactNodeViewRenderer } from '@tiptap/react';
import { TableView } from './TableView';

const CELL = '(paragraph+ | media)';

export const tableExtensions = [
  Table.extend({
    group: 'rtTable',
    addNodeView: () => ReactNodeViewRenderer(TableView, { contentDOMElementTag: 'tbody' }),
  }).configure({ resizable: false, HTMLAttributes: { class: 'rt-table' } }),
  TableRow,
  TableHeader.extend({ content: CELL }),
  TableCell.extend({ content: CELL }),
];

/** The table around the caret (or the cell selection): its node, its position, its start (inside), and the cell's
 *  offset in its map. */
export function tableAt(state: EditorState) {
  const $from = state.selection.$from;
  for (let d = $from.depth; d > 0; d--) {
    const node = $from.node(d);
    if (node.type.name !== 'table') continue;
    const start = $from.start(d);
    const cell = state.selection instanceof CellSelection ? state.selection.$headCell.pos : cellPos(state);
    return { node, pos: start - 1, start, map: TableMap.get(node), cell: cell === null ? null : cell - start };
  }
  return null;
}
/** The cell at the caret: its position, or null. */
export function cellPos(state: EditorState): number | null {
  const $from = state.selection.$from;
  for (let d = $from.depth; d > 0; d--) {
    const n = $from.node(d).type.name;
    if (n === 'tableCell' || n === 'tableHeader') return $from.before(d);
  }
  return null;
}
/** The cell node at the caret, or null. */
export function cellNode(state: EditorState): PmNode | null {
  const at = cellPos(state);
  return at === null ? null : state.doc.nodeAt(at);
}
/** The tables of the document. */
export function tableCount(doc: PmNode) {
  let n = 0;
  doc.forEach(b => {
    if (b.type.name === 'table') n++;
  });
  return n;
}

/** Runs `then` with the caret in the cell at `offset` of the table at `tablePos` (its last column's, its last row's). */
export function inCell(editor: Editor, tablePos: number, pick: (map: TableMap) => number, then: (e: Editor) => void) {
  const table = editor.state.doc.nodeAt(tablePos);
  if (table?.type.name !== 'table') return;
  const at = tablePos + 1 + pick(TableMap.get(table));
  editor.view.dispatch(editor.state.tr.setSelection(TextSelection.near(editor.state.doc.resolve(at + 1))));
  then(editor);
}

// ---- what a delete would take, tinted
type Doom = 'row' | 'col' | null;
const doomKey = new PluginKey<DecorationSet>('rt-doom');
function doomed(state: EditorState, what: Doom) {
  const t = what && tableAt(state);
  if (!t || t.cell === null) return DecorationSet.empty;
  const rect = t.map.findCell(t.cell);
  const area =
    what === 'row'
      ? { left: 0, right: t.map.width, top: rect.top, bottom: rect.bottom }
      : { left: rect.left, right: rect.right, top: 0, bottom: t.map.height };
  const out = t.map.cellsInRect(area).map(off => {
    const node = t.node.nodeAt(off)!;
    return Decoration.node(t.start + off, t.start + off + node.nodeSize, { class: 'rt-doomed' });
  });
  return DecorationSet.create(state.doc, out);
}
export const TableDoom = Extension.create({
  name: 'rtTableDoom',
  addProseMirrorPlugins: () => [
    new Plugin<DecorationSet>({
      key: doomKey,
      state: {
        init: () => DecorationSet.empty,
        apply: (tr, old, _, state) => {
          const what = tr.getMeta(doomKey) as Doom | undefined;
          if (what !== undefined) return doomed(state, what);
          return tr.docChanged || tr.selectionSet ? DecorationSet.empty : old;
        },
      },
      props: {
        decorations(state) {
          return doomKey.getState(state);
        },
      },
    }),
  ],
});
/** Tints the row or the column at the caret (null: none). */
export const doom = (editor: Editor, what: Doom) =>
  editor.view.dispatch(editor.state.tr.setMeta(doomKey, what).setMeta('addToHistory', false));

/** A press on the bands or the bar leaves the caret where it is (else the browser moves it out of the table, and they
 *  go before the click). */
export const keep = (e: { preventDefault: () => void }) => e.preventDefault();
