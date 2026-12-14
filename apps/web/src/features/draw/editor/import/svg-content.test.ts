// @vitest-environment happy-dom
// What an SVG's texts and embedded pictures become (openspec add-draw-app, « Importer, coller, déposer », « Un SVG avec
// un texte et une image »): a text — its lines, the font of Dessin its family stands for, size, weight, slant, colour,
// anchor, transform — a text layer whose box stays where the file anchors it; a `data:` picture of a PNG, JPEG, WebP or
// GIF — placed in its rectangle by `preserveAspectRatio`, its transform — an image layer; any other picture (an address,
// another type, an SVG inside) left out and counted. The sanitiser keeps those `data:` hrefs and nothing else (its
// pattern here, on the value DOMPurify gives it — its whitespace taken off; DOMPurify itself needs a real browser, the e2e step imports one in Chromium).
import {
  estimateText,
  FULL_PROFILE,
  layerMatrix,
  applyMatrix,
  type DrawDocument,
  type ImageLayer,
  type TextLayer,
} from '@slopesque/draw';
import { describe, expect, test } from 'vitest';
import { blank } from '../test/docs';
import { addSvg } from './place-svg';
import { readSvg, type SvgDrawing } from './svg';
import { DATA_IMAGE, SVG_URI } from './svg-purify';
import type { KeptPicture } from '../../../../lib/keep-picture';

const parse = (text: string) => new DOMParser().parseFromString(text, 'image/svg+xml').documentElement;
const svg = (body: string, attrs = 'viewBox="0 0 1024 768"') =>
  `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" ${attrs}>${body}</svg>`;
async function read(text: string): Promise<SvgDrawing> {
  const r = await readSvg(text, parse);
  if ('error' in r) throw new Error(r.error);
  return r;
}
const PNG = 'data:image/png;base64,iVBORw0KGgo=';
const canvas = (): DrawDocument => ({ ...blank(), canvas: { ...blank().canvas, width: 1024, height: 768 } });
const kept = (id: string, w: number, h: number): KeptPicture => ({
  id,
  blob: new Blob(['x']),
  asset: { mime: 'image/webp', w, h, bytes: 1 },
});
const place = (d: SvgDrawing, pictures = new Map<SvgDrawing['images'][number], KeptPicture>()) => {
  const r = addSvg(canvas(), d, pictures, FULL_PROFILE, estimateText);
  if (!r.ok) throw new Error('refused');
  return r;
};

describe('a text', () => {
  const TEXT = `<text x="100" y="200" font-family="'Lora', serif" font-size="40" font-weight="bold" font-style="italic" fill="#ff8000">Salut</text>`;

  test('its content, font, size, weight, slant and colour', async () => {
    const d = await read(svg(TEXT));
    expect(d.ignored).toBe(0);
    expect(d.texts).toHaveLength(1);
    expect(d.texts[0]).toMatchObject({
      text: 'Salut',
      font: 'lora',
      size: 40,
      weight: 700,
      italic: true,
      align: 'left',
      fill: '#ff8000ff',
      x: 100,
      y: 200,
    });
  });

  test('a text layer, its box where the file anchors it: the baseline starts at (100, 200)', async () => {
    const r = place(await read(svg(TEXT)));
    const layer = r.doc.layers.at(-1) as TextLayer;
    expect(layer).toMatchObject({ kind: 'text', text: 'Salut', font: 'lora', size: 40, weight: 700, italic: true });
    expect(layer.fill).toBe('#ff8000ff');
    expect(r.layers).toEqual([layer.id]);
    // 5 letters at 0.55 em: 110 wide, a line 46.4 high, the baseline 0.9 em under the top
    expect(layer.t).toMatchObject({ x: 100 + 55, rotation: 0, scaleX: 1, scaleY: 1 });
    expect(layer.t.y).toBeCloseTo(200 - 36 + 23.2);
  });

  test('centred and right anchors, the lines of tspans, a colour from the style and the group', async () => {
    const d = await read(
      svg(`<g fill="blue" style="font-family: monospace; font-size: 30px">
        <text x="500" y="100" text-anchor="middle"><tspan>Une</tspan> <tspan x="500" dy="1.2em">deux</tspan></text>
        <text x="900" y="300" text-anchor="end" fill="red" opacity="0.5">  fin  </text></g>`),
    );
    expect(d.texts.map(t => [t.text, t.align, t.font, t.size, t.fill])).toEqual([
      ['Une\ndeux', 'center', 'mono', 30, '#0000ffff'],
      ['fin', 'right', 'mono', 30, '#ff000080'],
    ]);
    const [centred, right] = place(d).doc.layers as [TextLayer, TextLayer];
    expect(centred.align).toBe('center');
    expect(centred.t.x).toBeCloseTo(500); // centred: the anchor is its centre
    expect(right.t.x).toBeCloseTo(900 - (3 * 30 * 0.55) / 2);
  });

  test('a position on the first tspan; a text with no fill, or empty, is not drawn', async () => {
    const d = await read(
      svg(`<text><tspan x="10" y="20">ici</tspan></text><text fill="none">non</text><text>   </text>`),
    );
    expect(d.texts).toHaveLength(1);
    expect(d.texts[0]).toMatchObject({ text: 'ici', x: 10, y: 20, font: 'inter', size: 16 });
  });

  test('its transform: a rotation turns the layer, a scale folds into its size', async () => {
    const d = await read(svg(`<text transform="translate(300 300) rotate(90) scale(2)" font-size="20">A</text>`));
    const layer = place(d).doc.layers.at(-1) as TextLayer;
    expect(layer.t.rotation).toBeCloseTo(90);
    expect(layer.size).toBeCloseTo(40);
    expect(layer.t).toMatchObject({ scaleX: 1, scaleY: 1 });
    // the anchor (0, 0) of the text is at (300, 300) on the canvas whatever the box
    const anchor = applyMatrix(layerMatrix(layer.t), { x: -(0.55 * 40) / 2, y: 0.9 * 40 - (40 * 1.16) / 2 });
    expect(anchor.x).toBeCloseTo(300);
    expect(anchor.y).toBeCloseTo(300);
  });

  test('an SVG scaled into the canvas scales its texts with it', async () => {
    const d = await read(
      svg(`<text x="50" y="50" font-size="10">A</text><rect width="1" height="1"/>`, 'viewBox="0 0 512 384"'),
    );
    expect([d.width, d.height]).toEqual([1024, 768]); // brought up by 2
    const layer = place(d).doc.layers.find(l => l.kind === 'text') as TextLayer;
    expect(layer.size).toBeCloseTo(20);
  });
});

describe('a picture', () => {
  const IMAGE = (attrs: string) => `<image ${attrs} href="${PNG}"/>`;

  test('a data: PNG, JPEG, WebP or GIF is read; its rectangle, fit and place kept', async () => {
    const d = await read(
      svg(
        ['png', 'jpeg', 'webp', 'gif']
          .map(t => `<image x="1" y="2" width="30" height="20" href="data:image/${t};base64,AAAA"/>`)
          .join('') + `<image xlink:href="${PNG}" width="10" height="10" preserveAspectRatio="xMinYMax meet"/>`,
      ),
    );
    expect(d.ignored).toBe(0);
    expect(d.images.map(i => i.mime)).toEqual(['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/png']);
    expect(d.images[0]).toMatchObject({ x: 1, y: 2, width: 30, height: 20, stretch: false, align: { x: 0.5, y: 0.5 } });
    expect(d.images[4]).toMatchObject({ align: { x: 0, y: 1 } });
  });

  test('anything else is left out and counted: an address, a script, another type, an SVG inside, no area', async () => {
    const d = await read(
      svg(
        [
          `<image href="https://evil.example/a.png" width="5" height="5"/>`,
          `<image href="http://evil.example/a.png" width="5" height="5"/>`,
          `<image href="javascript:alert(1)" width="5" height="5"/>`,
          `<image href="data:image/svg+xml;base64,PHN2Zy8+" width="5" height="5"/>`,
          `<image href="data:text/html;base64,PGI+" width="5" height="5"/>`,
          `<image href="data:image/png,notbase64" width="5" height="5"/>`,
          `<image href="${PNG}" width="0" height="5"/>`,
          `<image width="5" height="5"/>`,
        ].join('') + `<rect width="5" height="5"/>`,
      ),
    );
    expect(d.images).toHaveLength(0);
    expect(d.ignored).toBe(8);
    expect(JSON.stringify(d)).not.toContain('evil');
  });

  test('an image layer in its rectangle: contained (centred), stretched, at the canvas’s scale', async () => {
    const d = await read(
      svg(
        IMAGE('x="100" y="100" width="200" height="200"') +
          IMAGE('x="400" y="100" width="200" height="100" preserveAspectRatio="none"'),
      ),
    );
    const pictures = new Map(d.images.map((i, n) => [i, kept(`id${n}`.padEnd(64, '0'), 100, 50)]));
    const [contain, stretch] = place(d, pictures).doc.layers as [ImageLayer, ImageLayer];
    // 100 × 50 contained in 200 × 200: 200 × 100 centred, so its centre is the rectangle's
    expect(contain).toMatchObject({ kind: 'image', w: 100, h: 50 });
    expect(contain.t).toMatchObject({ x: 200, y: 200, scaleX: 2, scaleY: 2, lockRatio: true });
    // stretched to 200 × 100: its ratio is free
    expect(stretch.t).toMatchObject({ x: 500, y: 150, scaleX: 2, scaleY: 2, lockRatio: false });
  });

  test('no size: the picture’s own; the layers bottom to top: pictures, vectors, texts; the assets noted', async () => {
    const d = await read(
      svg(`<text x="5" y="50">t</text><rect width="10" height="10"/><image x="7" y="8" href="${PNG}"/>`),
    );
    const pictures = new Map([[d.images[0]!, kept('a'.repeat(64), 60, 40)]]);
    const r = place(d, pictures);
    expect(r.doc.layers.map(l => l.kind)).toEqual(['image', 'vector', 'text']);
    expect((r.doc.layers[0] as ImageLayer).t).toMatchObject({ x: 37, y: 28, scaleX: 1 });
    expect(r.doc.assets['a'.repeat(64)]).toMatchObject({ w: 60, h: 40 });
  });

  test('the layers’ limit refuses the whole drawing', async () => {
    const d = await read(svg(`<text x="5" y="5">a</text><text x="5" y="9">b</text>`));
    const narrow = { ...FULL_PROFILE, limits: { ...FULL_PROFILE.limits, layers: 1 } };
    expect(addSvg(canvas(), d, new Map(), narrow, estimateText)).toMatchObject({
      ok: false,
      refusal: { kind: 'layers', limit: 1 },
    });
  });
});

describe('what the sanitiser lets through', () => {
  const ok = (v: string) => SVG_URI.test(v);
  test('a reference inside the file, no scheme at all, and the embedded pictures of the four types', () => {
    for (const v of ['#grad', '12.5', 'url(#a)', 'M0 0L1 1', 'red', '']) expect(ok(v), v).toBe(true);
    for (const t of ['png', 'jpeg', 'webp', 'gif', 'PNG']) expect(ok(`data:image/${t};base64,AAAA`), t).toBe(true);
    expect(DATA_IMAGE.test(PNG)).toBe(true);
  });
  test('never an address elsewhere, a script, another type of data, nor data that is not base64', () => {
    for (const v of [
      'http://evil.example/x.png',
      'https://evil.example/x.png',
      '//evil.example/x.png',
      'javascript:alert(1)',
      ' javascript:alert(1)',
      'data:image/svg+xml;base64,PHN2Zy8+',
      'data:text/html;base64,PGI+',
      'data:image/png,AAAA',
      'data:application/javascript;base64,AAAA',
      'file:///etc/passwd',
      'blob:https://x/1',
    ])
      expect(ok(v.replace(/\s/g, '')), v).toBe(false);
  });
});
