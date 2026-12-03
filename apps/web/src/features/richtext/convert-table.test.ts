// A table between the editor and the document (openspec: add-richtext-app, « Tableaux »): its cells' spans (clamped
// to 8 columns and 40 lines), their alignments (an unknown one dropped; a cell's line has none of its own), a cell's
// lines or its media alone, an empty cell kept as one empty line, Tiptap's column widths left out; and back to the
// editor the same.
import { checkDoc, richDoc } from '@slopesque/shared';
import { describe, expect, it } from 'vitest';
import { fromEditor, toEditor, type PmNode } from './convert';

const PIC = '0b7c6a1e-1111-4222-8333-944455566677';
const cell = (type: string, attrs: Record<string, unknown>, content?: PmNode[]): PmNode => ({
  type,
  attrs: { colspan: 1, rowspan: 1, colwidth: null, align: null, ...attrs },
  ...(content ? { content } : {}),
});
const para = (text: string): PmNode => ({ type: 'paragraph', content: [{ type: 'text', text }] });
const tiptap: PmNode = {
  type: 'doc',
  content: [
    {
      type: 'table',
      content: [
        {
          type: 'tableRow',
          content: [
            cell('tableHeader', { colspan: 2, colwidth: [120, 80] }, [para('Joueur')]),
            cell('tableHeader', { align: 'right', valign: 'middle' }, [para('Points')]),
          ],
        },
        {
          type: 'tableRow',
          content: [
            cell('tableCell', { align: 'justify', valign: 'baseline' }, [
              { ...para('Léa'), attrs: { align: 'center' } },
              para('2e ligne'),
            ]),
            cell('tableCell', {}, [
              {
                type: 'media',
                attrs: { kind: 'image', ref: PIC, gif: null, size: 'l', align: 'left', caption: null, src: 'blob:x' },
              },
            ]),
            cell('tableCell', { align: 'right' }, [{ type: 'paragraph' }]),
          ],
        },
      ],
    },
  ],
};

describe('a table', () => {
  const { doc, pictures } = fromEditor(tiptap, '');
  it('gives a table the server accepts', () => {
    expect(richDoc.safeParse(doc).success).toBe(true);
    expect(checkDoc(doc)).toBeNull();
  });
  it('keeps the spans and the alignment, drops the widths and an unknown alignment', () => {
    const [head, row] = doc.content[0]!.type === 'table' ? doc.content[0]!.content : [];
    expect(head!.content.map(c => [c.type, c.attrs])).toEqual([
      ['tableHeader', { colspan: 2, rowspan: 1, align: null, valign: null }],
      ['tableHeader', { colspan: 1, rowspan: 1, align: 'right', valign: 'middle' }],
    ]);
    expect(row!.content[0]!.attrs).toMatchObject({ align: null, valign: null });
    // a cell's line has no alignment of its own (the cell's)
    expect(row!.content[0]!.content[0]).toEqual({
      type: 'paragraph',
      content: [{ type: 'text', text: 'Léa', marks: [] }],
    });
    expect(row!.content[0]!.content).toHaveLength(2);
  });
  it('keeps a cell’s media alone, its picture put apart; an empty cell as one empty line', () => {
    const [, row] = doc.content[0]!.type === 'table' ? doc.content[0]!.content : [];
    expect(row!.content[1]!.content).toEqual([
      { type: 'media', attrs: { kind: 'image', ref: PIC, gif: null, size: 'l', align: 'left', caption: null } },
    ]);
    expect(pictures[PIC]).toMatchObject({ src: 'blob:x' });
    expect(row!.content[2]!.content).toEqual([{ type: 'paragraph', content: [] }]);
  });
  it('clamps a span past the limits', () => {
    const big = fromEditor(
      {
        type: 'doc',
        content: [
          { type: 'table', content: [{ type: 'tableRow', content: [cell('tableCell', { colspan: 12, rowspan: 0 })] }] },
        ],
      },
      '',
    ).doc.content[0]!;
    expect(big.type === 'table' && big.content[0]!.content[0]!.attrs).toEqual({
      colspan: 8,
      rowspan: 1,
      align: null,
      valign: null,
    });
  });
  it('comes back the same from the editor', () => {
    const back = toEditor({ doc, pictures }, new Set());
    expect(back.content![0]!.content![0]!.content![0]!.attrs).toMatchObject({ colspan: 2, colwidth: null });
    expect(fromEditor(back, '')).toEqual({ doc, pictures });
  });
});
