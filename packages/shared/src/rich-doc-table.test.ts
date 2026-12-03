import { describe, expect, it } from 'vitest';
import { checkDoc, docChars, docMedia, docSummary, docText, renameEmojiInDoc } from './rich-doc-text.js';
import { TABLE_MALFORMED, TABLE_TOO_BIG, TOO_MANY_TABLES, tableGrid } from './rich-doc-table.js';
import { richDoc, type DocCellBlock, type DocTable, type DocTableCell, type RichDoc } from './rich-doc.js';

const PIC = '0b7c6a1e-1111-4222-8333-944455566677';
const HUGO = '6c1f7a7e-6a3b-4e4c-9d7e-1b2c3d4e5f60';
const para = (text: string): DocCellBlock => ({
  type: 'paragraph',
  content: text ? [{ type: 'text', text, marks: [] }] : [],
});
const cell = (text: string, colspan = 1, rowspan = 1, header = false): DocTableCell => ({
  type: header ? 'tableHeader' : 'tableCell',
  attrs: { colspan, rowspan, align: null, valign: null },
  content: [para(text)],
});
const table = (...rows: DocTableCell[][]): DocTable => ({
  type: 'table',
  content: rows.map(content => ({ type: 'tableRow', content })),
});
const doc = (...content: RichDoc['content']): RichDoc => ({ v: 1, title: 'Scores', content });
const grid = (rows: number, cols: number) =>
  table(...Array.from({ length: rows }, (_, r) => Array.from({ length: cols }, (_, c) => cell(`${r}${c}`))));

describe('a table', () => {
  it('is a block of the document, its cells text or one media', () => {
    const media: DocTableCell = {
      type: 'tableCell',
      attrs: { colspan: 1, rowspan: 1, align: 'center', valign: null },
      content: [
        { type: 'media', attrs: { kind: 'image', ref: PIC, gif: null, size: 's', align: 'left', caption: null } },
      ],
    };
    const d = doc(table([cell('Joueur', 1, 1, true), cell('Points', 1, 1, true)], [cell('Léa'), media]));
    expect(richDoc.safeParse(d).success).toBe(true);
    expect(checkDoc(d)).toBeNull();
    expect(docMedia(d)).toHaveLength(1);
    // a media beside text in a cell, a list in a cell, a table in a cell: refused by the schema
    const mixed = { ...media, content: [para('x'), media.content[0]!] };
    expect(richDoc.safeParse(doc(table([mixed]))).success).toBe(false);
    const list = { ...cell('x'), content: [{ type: 'bulletList', content: [] }] };
    expect(
      richDoc.safeParse({ ...doc(), content: [{ type: 'table', content: [{ type: 'tableRow', content: [list] }] }] })
        .success,
    ).toBe(false);
    const bad = { ...cell('x'), attrs: { colspan: 1, rowspan: 1, align: 'justify' } };
    expect(
      richDoc.safeParse({ ...doc(), content: [{ type: 'table', content: [{ type: 'tableRow', content: [bad] }] }] })
        .success,
    ).toBe(false);
  });

  it('counts its text in the characters and its lines in the message text', () => {
    const d = doc(table([cell('Léa'), cell('+120')]));
    expect(docChars(d)).toBe(7);
    expect(docText(d).text).toBe('Scores\nLéa\n+120');
    const m = doc(
      table([
        {
          ...cell(''),
          content: [{ type: 'paragraph', content: [{ type: 'mention', attrs: { id: HUGO, label: 'Hugo' } }] }],
        },
      ]),
    );
    expect(docText(m).claims).toEqual([{ id: HUGO, at: 7 }]);
  });

  it('is said in the summary', () => {
    expect(docSummary(doc(grid(2, 2), grid(1, 1)))).toMatch(/^\d+ caractères · 2 tableaux$/);
  });

  it('renames the room emoji in its cells', () => {
    const d = renameEmojiInDoc(doc(table([cell('trop :ouf:')])), 'ouf', 'pfiou')!;
    expect(docText(d).text).toBe('Scores\ntrop :pfiou:');
  });
});

describe('its grid', () => {
  it('measures a whole table, merged cells included', () => {
    expect(tableGrid(grid(3, 3))).toEqual({ cols: 3 });
    // a cell over two columns, one over two rows
    const merged = table([cell('a', 2), cell('b', 1, 2)], [cell('c'), cell('d')]);
    expect(tableGrid(merged)).toEqual({ cols: 3 });
    expect(checkDoc(doc(merged))).toBeNull();
  });
  it('refuses overlapping, overflowing or ragged cells', () => {
    // two rowspans meet in the same place
    expect(tableGrid(table([cell('a', 1, 2), cell('b')], [cell('c', 2)]))).toEqual({ error: TABLE_MALFORMED });
    // a rowspan past the last row
    expect(tableGrid(table([cell('a', 1, 3)], [cell('b')]))).toEqual({ error: TABLE_MALFORMED });
    // rows of different widths
    expect(tableGrid(table([cell('a'), cell('b')], [cell('c')]))).toEqual({ error: TABLE_MALFORMED });
    expect(checkDoc(doc(table([cell('a'), cell('b')], [cell('c')])))).toBe(TABLE_MALFORMED);
  });
  it('holds 8 columns and 40 rows, 5 tables at most', () => {
    expect(checkDoc(doc(grid(40, 8)))).toBeNull();
    expect(checkDoc(doc(grid(1, 9)))).not.toBeNull();
    expect(tableGrid(grid(1, 9))).toEqual({ error: TABLE_TOO_BIG });
    expect(richDoc.safeParse(doc(grid(41, 1))).success).toBe(false);
    expect(checkDoc(doc(grid(1, 1), grid(1, 1), grid(1, 1), grid(1, 1), grid(1, 1)))).toBeNull();
    expect(checkDoc(doc(grid(1, 1), grid(1, 1), grid(1, 1), grid(1, 1), grid(1, 1), grid(1, 1)))).toBe(TOO_MANY_TABLES);
  });
});
