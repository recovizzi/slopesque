import { describe, expect, it } from 'vitest';
import type { PmNode } from '../convert';
import { cropPasted, cropTable, TABLE_CROPPED } from './table-paste';

const cell = (text: string, colspan = 1, rowspan = 1): PmNode => ({
  type: 'tableCell',
  attrs: { colspan, rowspan, colwidth: [80] },
  content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
});
const table = (rows: number, cols: number): PmNode => ({
  type: 'table',
  content: Array.from({ length: rows }, (_, r) => ({
    type: 'tableRow',
    content: Array.from({ length: cols }, (_, c) => cell(`${r}:${c}`)),
  })),
});
const size = (t: PmNode) => [t.content!.length, t.content![0]!.content!.length];

describe('a table pasted', () => {
  it('within the limits stays as it is (widths dropped)', () => {
    const { table: t, cropped } = cropTable(table(3, 3));
    expect(cropped).toBe(false);
    expect(size(t)).toEqual([3, 3]);
    expect(t.content![0]!.content![0]!.attrs!.colwidth).toBeNull();
  });
  it('is cut to 8 columns and 40 rows, its spans shortened', () => {
    const { table: t, cropped } = cropTable(table(50, 12));
    expect(cropped).toBe(true);
    expect(size(t)).toEqual([40, 8]);
    const wide = cropTable({ type: 'table', content: [{ type: 'tableRow', content: [cell('a', 6), cell('b', 4)] }] });
    expect(wide.table.content![0]!.content!.map(c => c.attrs!.colspan)).toEqual([6, 2]);
    const tall = cropTable({ type: 'table', content: [{ type: 'tableRow', content: [cell('a', 1, 3)] }] });
    expect(tall.table.content![0]!.content![0]!.attrs!.rowspan).toBe(1);
  });
  it('says it, and drops the tables past the room left', () => {
    expect(cropPasted([table(50, 12)], 5).note).toBe(TABLE_CROPPED);
    const two = cropPasted([table(1, 1), { type: 'paragraph' }, table(1, 1)], 1);
    expect(two.nodes.map(n => n.type)).toEqual(['table', 'paragraph']);
    expect(two.note).toBe('5 tableaux au plus dans un document.');
    expect(cropPasted([table(2, 2)], 5).note).toBeNull();
  });
});
