// The handle's SVG (design.md § 4, spec « Télécharger »): the text of a vector work with its texts as texts, null (and
// the reasons in `info()`) for a work with a picture; the fonts' embedding (base64 of the woff2 file).
import { makeImage, makeText, type DrawDocument } from '@slopesque/draw';
import { describe, expect, test } from 'vitest';
import { toBase64 } from './fonts/svg-fonts';
import { editorHandle } from './handle';
import type { DrawRenderer } from './engine/types';
import { blank, plus, storeOf } from './test/docs';

const renderer: DrawRenderer = {
  still: () => Promise.resolve(new Blob()),
  dispose: () => undefined,
};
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

test('a font file as base64, chunk by chunk (no stack overflow on a large file)', () => {
  expect(toBase64(new Uint8Array([104, 105]))).toBe('aGk=');
  expect(toBase64(new Uint8Array(200_000)).length).toBe(Math.ceil(200_000 / 3) * 4);
});
