// @vitest-environment happy-dom
// Alignments in the editor (openspec: add-richtext-app, « Mise en forme et raccourcis », « Tableaux », decision 12):
// a line centred (its class), its alignment at the caret; in a table, the caret's cell alone aligned (not its column),
// every cell of a cell selection, a merged cell aligned and centred vertically like any other; the bar B's alignment
// aligns the cells in a table. A headless editor on the same schema (the table without its React view).
import { Editor } from '@tiptap/core';
import { Table, TableCell, TableHeader, TableRow } from '@tiptap/extension-table';
import { CellSelection } from '@tiptap/pm/tables';
import { TextSelection } from '@tiptap/pm/state';
import { StarterKit } from '@tiptap/starter-kit';
import { afterEach, expect, test } from 'vitest';
import { alignAt, cellAlignAttrs, setAlign, setCells, TextAlign } from './align';

const cellOf = (Base: typeof TableCell) =>
  Base.extend({
    addAttributes() {
      return { ...this.parent?.(), ...cellAlignAttrs };
    },
  });
const td = (text: string, attrs: Record<string, unknown> = {}) => ({
  type: 'tableCell',
  attrs: { colspan: 1, rowspan: 1, ...attrs },
  content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
});
// a 2 × 3 table: « Léa » over two rows (merged), « 12 » and « 9 », « Hugo » and « 7 »
const content = {
  type: 'doc',
  content: [
    { type: 'paragraph', content: [{ type: 'text', text: 'Scores' }] },
    {
      type: 'table',
      content: [
        { type: 'tableRow', content: [td('Léa', { rowspan: 2 }), td('12')] },
        { type: 'tableRow', content: [td('9')] },
        { type: 'tableRow', content: [td('Hugo'), td('7')] },
      ],
    },
  ],
};
let editor: Editor;
const make = () =>
  (editor = new Editor({
    extensions: [StarterKit, Table, TableRow, cellOf(TableHeader as typeof TableCell), cellOf(TableCell), TextAlign],
    content,
  }));
afterEach(() => editor.destroy());
/** The caret in the text `text`. */
function caretIn(text: string) {
  let at = -1;
  editor.state.doc.descendants((n, pos) => {
    if (n.isText && n.text === text) at = pos + 1;
  });
  editor.view.dispatch(editor.state.tr.setSelection(TextSelection.create(editor.state.doc, at)));
}
/** Each cell's text and alignments. */
const cells = () => {
  const out: Record<string, [unknown, unknown]> = {};
  editor.state.doc.descendants(n => {
    if (n.type.name === 'tableCell') out[n.textContent] = [n.attrs.align, n.attrs.valign];
  });
  return out;
};
/** The position of the cell holding `text`. */
const cellAt = (text: string) => {
  let at = -1;
  editor.state.doc.descendants((n, pos) => {
    if (n.type.name === 'tableCell' && n.textContent === text) at = pos;
  });
  return at;
};

test('a line centred: its class, its alignment at the caret; left is none', () => {
  make();
  caretIn('Scores');
  setAlign(editor, 'center');
  expect(editor.getHTML()).toContain('<p class="align-center">Scores</p>');
  expect(alignAt(editor.state)).toEqual({ align: 'center', valign: null });
  setAlign(editor, 'left');
  expect(editor.state.doc.firstChild!.attrs.align).toBeNull();
});

test('in a table: the caret’s cell alone, not its column; the bar B’s alignment too', () => {
  make();
  caretIn('12');
  setCells(editor, { align: 'right' });
  expect(cells()).toMatchObject({ '12': ['right', null], '7': [null, null], Léa: [null, null] });
  caretIn('7');
  setAlign(editor, 'center');
  expect(cells()['7']).toEqual(['center', null]);
  expect(editor.state.doc.firstChild!.attrs.align).toBeNull();
});

test('a merged cell aligns and centres vertically like any other', () => {
  make();
  caretIn('Léa');
  setCells(editor, { align: 'center', valign: 'middle' });
  expect(cells()['Léa']).toEqual(['center', 'middle']);
  expect(alignAt(editor.state)).toEqual({ align: 'center', valign: 'middle' });
  expect(editor.getHTML()).toMatch(/<td rowspan="2" class="align-center valign-middle">/);
});

test('a cell selection: every cell of it, the merged one included', () => {
  make();
  const sel = CellSelection.create(editor.state.doc, cellAt('Léa'), cellAt('7'));
  editor.view.dispatch(editor.state.tr.setSelection(sel));
  setCells(editor, { valign: 'bottom' });
  expect(Object.values(cells()).map(c => c[1])).toEqual(['bottom', 'bottom', 'bottom', 'bottom', 'bottom']);
});
