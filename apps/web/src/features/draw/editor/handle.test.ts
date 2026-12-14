// The handle's SVG (design.md § 4, spec « Télécharger »): the text of a vector work with its texts as texts, null (and
// the reasons in `info()`) for a work with a picture; the fonts' embedding (base64 of the woff2 file).
import { makeImage, makeText, type DrawDocument } from '@slopesque/draw';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { svgFonts, toBase64 } from './fonts/svg-fonts';
import { editorHandle } from './handle';
import { blank, plus, storeOf } from './test/docs';
import { fakeRenderer } from './test/fake-engine';

const { renderer } = fakeRenderer();
const handleOf = (doc: DrawDocument) => editorHandle(storeOf(doc), renderer);
const text = (doc: DrawDocument) =>
  plus(
    doc,
    makeText(
      doc,
      { text: 'Salut', font: 'caveat', size: 40, weight: 400, italic: false, align: 'left' },
      { x: 80, y: 60 },
    ),
  );

describe('handle.svg()', () => {
  test('a vector work: an SVG that keeps its text as text', async () => {
    const h = handleOf(text(blank()));
    expect(h.info().vectorOnly).toBe(true);
    const svg = await h.svg();
    expect(svg).toContain('<svg ');
    expect(svg).toContain('Salut');
  });

  test('a picture in it: no SVG, and the reason', async () => {
    const doc = plus(text(blank()), makeImage(blank(), { asset: 'b1', w: 10, h: 10 }, { x: 5, y: 5 }));
    const h = handleOf(doc);
    expect(h.info()).toMatchObject({ vectorOnly: false, svgBlockers: ['Une image ne passe pas en SVG'] });
    await expect(h.svg()).resolves.toBeNull();
  });
});

describe('handle.apply()', () => {
  test('one step with the pictures it brings; the same gesture’s changes, one step', () => {
    const store = storeOf(blank());
    const h = editorHandle(store, renderer);
    const blob = new Blob(['p'], { type: 'image/png' });
    const asset = { mime: 'image/png', w: 10, h: 10, bytes: 1 };
    const withPicture = (d: DrawDocument) => {
      const doc = { ...d, assets: { ...d.assets, b9: asset } };
      return plus(doc, makeImage(doc, { asset: 'b9', w: 10, h: 10 }, { x: 5, y: 5 }));
    };
    expect(h.apply(withPicture, { blobs: new Map([['b9', blob]]) })).toBe(true);
    expect(store.getState().blobs.get('b9')).toBe(blob);
    const steps = store.getState().history.past.length;
    const fade = (o: number) => (d: DrawDocument) => ({ ...d, layers: d.layers.map(l => ({ ...l, opacity: o })) });
    h.apply(fade(0.5), { gesture: 'opacity' });
    h.apply(fade(0.4), { gesture: 'opacity' });
    expect(store.getState().history.past.length).toBe(steps + 1);
  });
});

test('a font file as base64, chunk by chunk (no stack overflow on a large file)', () => {
  expect(toBase64(new Uint8Array([104, 105]))).toBe('aGk=');
  expect(toBase64(new Uint8Array(200_000)).length).toBe(Math.ceil(200_000 / 3) * 4);
});

describe('the fonts an SVG embeds', () => {
  afterEach(() => void vi.unstubAllGlobals());
  const inter = (weight: number) =>
    makeText(blank(), { text: 'A', font: 'inter', size: 20, weight, italic: false, align: 'left' }, { x: 9, y: 9 });

  test('the files of the weights its texts use, from the bundled fonts', async () => {
    vi.stubGlobal('fetch', () => Promise.resolve(new Response(new Uint8Array([104, 105]))));
    const fonts = await svgFonts(plus(blank(), inter(700)));
    expect(fonts.inter).toEqual({ family: 'Inter', files: [{ woff2: 'aGk=', weight: '700' }] });
  });

  test('a font that cannot be read is left out (the SVG falls back on its generic family)', async () => {
    vi.stubGlobal('fetch', () => Promise.resolve(new Response(null, { status: 404 })));
    expect(await svgFonts(plus(blank(), inter(400)))).toEqual({});
  });
});
