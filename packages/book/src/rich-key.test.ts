// The key of a rich layer's picture (invariant 9): what the picture is made from, nothing else; a stale picture found.
import { makeRich, setRichPicture, type RichLayer } from '@slopesque/draw';
import { describe, expect, it } from 'vitest';
import { richTextOf } from './draw-seam.js';
import { bookTextLook, richKeyContext, richPictureKey, stalePictures } from './rich-key.js';
import { book, pages } from './test-support.js';

const para = (text: string) => ({
  type: 'paragraph',
  attrs: { align: null, leading: null },
  content: text ? [{ type: 'text', text, marks: [] }] : [],
});
const doc = (...texts: string[]) => ({ v: 1, dialect: 'book', content: texts.map(para) });

function richPage(text = 'Il était une fois') {
  const p = pages()[1];
  const layer = makeRich(p.draw, { w: 800, h: 400, doc: doc(text), valign: 'top' }, { x: 1311, y: 1311 });
  return { ...p.draw, layers: [layer] };
}
const only = (d: { layers: unknown[] }) => d.layers[0] as RichLayer;

describe('the key of a rich layer’s picture', () => {
  const ctx = richKeyContext(book());

  it('is the same for the same text, box and book; another for any of them changed', () => {
    const l = only(richPage());
    const k = richPictureKey(l, ctx);
    expect(k).toMatch(/^r1-[0-9a-f]{16}$/);
    expect(richPictureKey(structuredClone(l), richKeyContext(book()))).toBe(k);
    expect(richPictureKey({ ...l, doc: doc('Il était deux fois') }, ctx)).not.toBe(k);
    expect(richPictureKey({ ...l, w: 801 }, ctx)).not.toBe(k);
    expect(richPictureKey({ ...l, valign: 'center' }, ctx)).not.toBe(k);
    expect(richPictureKey({ ...l, fit: { on: false, scale: 1 } }, ctx)).not.toBe(k);
    const blue = { ...ctx, look: { ...ctx.look, color: '#0000ff' } };
    expect(richPictureKey(l, blue)).not.toBe(k);
    const font = { ...ctx, fonts: [{ family: 'Ma Police', assetId: 'a'.repeat(64) }] };
    expect(richPictureKey(l, font)).not.toBe(k);
  });

  it('ignores where the box is and the fitting’s measured scale (the picture is the box’s own)', () => {
    const l = only(richPage());
    const k = richPictureKey(l, ctx);
    expect(richPictureKey({ ...l, t: { ...l.t, x: 10, rotation: 30 } }, ctx)).toBe(k);
    expect(richPictureKey({ ...l, fit: { on: true, scale: 0.5 } }, ctx)).toBe(k);
  });

  it('finds the pictures missing or no longer their layer’s', () => {
    const d = richPage();
    const l = only(d);
    expect(stalePictures(d, ctx).map(x => x.id)).toEqual([l.id]);
    const asset = { mime: 'image/png', w: 800, h: 400, bytes: 10 };
    const done = setRichPicture(d, l.id, { id: 'b'.repeat(64), asset }, richPictureKey(l, ctx));
    expect(stalePictures(done, ctx)).toEqual([]);
    const written = { ...done, layers: [{ ...only(done), doc: doc('Autre chose') }] };
    expect(stalePictures(written, ctx).map(x => x.id)).toEqual([l.id]);
  });

  it('reads the book’s defaults as its look', () => {
    expect(bookTextLook(book())).toEqual({
      font: book().defaults.fontFamily,
      size: book().defaults.fontSizePt,
      color: book().defaults.textColor.toLowerCase(),
      leading: 1.3,
    });
  });
});

describe('a rich layer’s text at the seam', () => {
  it('is the book’s dialect, or nothing', () => {
    const l = only(richPage());
    expect(richTextOf(l)?.dialect).toBe('book');
    expect(richTextOf({ ...l, doc: { v: 1, content: [{ type: 'table' }] } })).toBeNull();
  });
});
