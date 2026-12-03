// Alignments in a document (openspec: add-richtext-app, « Format du document validé par le serveur », decision 12):
// a paragraph's and a heading's `align`, a cell's `align` and `valign`, known values only; a document kept before them
// (no alignment written) still valid, read as left and top; a cell's line has no alignment of its own.
import { describe, expect, it } from 'vitest';
import { checkDoc } from './rich-doc-text.js';
import { richDoc, type RichDoc } from './rich-doc.js';

const text = (t: string) => [{ type: 'text', text: t, marks: [] }];
const doc = (...content: unknown[]) => ({ v: 1, title: '', content });
const cell = (attrs: Record<string, unknown>, content: unknown[] = [{ type: 'paragraph', content: text('12') }]) => ({
  type: 'table',
  content: [
    { type: 'tableRow', content: [{ type: 'tableCell', attrs: { colspan: 1, rowspan: 1, ...attrs }, content }] },
  ],
});
const parse = (d: unknown) => richDoc.safeParse(d);

describe('alignments', () => {
  it('takes a paragraph and a heading centred or on the right', () => {
    const d = doc(
      { type: 'paragraph', attrs: { align: 'center' }, content: text('Bienvenue') },
      { type: 'heading', attrs: { level: 1, align: 'right' }, content: text('Scores') },
    );
    const r = parse(d);
    expect(r.success).toBe(true);
    expect(checkDoc(r.data as RichDoc)).toBeNull();
  });
  it('refuses an alignment it does not know', () => {
    expect(parse(doc({ type: 'paragraph', attrs: { align: 'justify' }, content: [] })).success).toBe(false);
    expect(parse(doc({ type: 'heading', attrs: { level: 2, align: 'middle' }, content: [] })).success).toBe(false);
    expect(parse(doc(cell({ align: 'justify', valign: null }))).success).toBe(false);
    expect(parse(doc(cell({ align: null, valign: 'baseline' }))).success).toBe(false);
  });
  it('takes a cell aligned on both axes', () => {
    const r = parse(doc(cell({ align: 'right', valign: 'middle' })));
    expect(r.success && r.data.content[0]).toMatchObject({
      content: [{ content: [{ attrs: { align: 'right', valign: 'middle' } }] }],
    });
  });
  it('reads a document kept before the alignments as left and top', () => {
    const r = parse(
      doc(
        { type: 'paragraph', content: text('Avant') },
        { type: 'heading', attrs: { level: 1 }, content: text('Titre') },
        cell({ align: null }),
      ),
    );
    expect(r.success).toBe(true);
    expect(r.data!.content).toMatchObject([
      { attrs: { align: null } },
      { attrs: { level: 1, align: null } },
      { content: [{ content: [{ attrs: { align: null, valign: null } }] }] },
    ]);
  });
  it('refuses a cell’s line with an alignment of its own', () => {
    const line = { type: 'paragraph', attrs: { align: 'center' }, content: text('12') };
    expect(parse(doc(cell({ align: null, valign: null }, [line]))).success).toBe(false);
  });
});
