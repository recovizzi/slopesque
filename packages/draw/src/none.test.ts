// « Aucune » (a colour that is null): shapes and vectors without an inside or an outline, the recolouring and the
// bucket with it, X and D, the ink colour of the brush and the text, the SVG, and the older projects that open.
import { describe, expect, it } from 'vitest';
import { parseDocument } from './document.js';
import { makeShape, makeText } from './layers.js';
import { bucketFill } from './ops/bucket.js';
import { recolour, rememberColour, setColour, swapColours, toggleBlackWhite } from './ops/paint.js';
import { BLACK, inkColour, WHITE } from './palette.js';
import { toSvg } from './svg/svg.js';
import { blank, plus, withRects } from './test-support.js';

const PINK = '#e05a8aff';
const GREEN = '#2fa36bff';
const none = (primary: string | null, secondary: string | null) => {
  let d = blank();
  d = setColour(d, 'primary', primary);
  return setColour(d, 'secondary', secondary);
};
const at = { x: 100, y: 100 };
const rect = (d: ReturnType<typeof blank>) => makeShape(d, { shape: 'rect', w: 100, h: 50, strokeWidth: 3 }, at);

describe('a shape drawn with « Aucune »', () => {
  it('has no inside with none as the primary, no outline with none as the secondary, both are allowed', () => {
    expect(rect(none(null, PINK))).toMatchObject({ fill: null, stroke: { paint: PINK } });
    expect(rect(none(GREEN, null))).toMatchObject({ fill: GREEN, stroke: null });
    expect(rect(none(null, null))).toMatchObject({ fill: null, stroke: null });
    const line = makeShape(none(GREEN, null), { shape: 'line', w: 80, h: 0, strokeWidth: 0 }, at);
    expect(line.stroke).toBeNull();
  });

  it('is only an outline in the SVG: fill none, the outline painted; none as the secondary paints no stroke', () => {
    const d = none(null, PINK);
    const svg = toSvg(plus(d, rect(d)), {});
    expect(svg).toContain('fill="none"');
    expect(svg).toContain('stroke="#e05a8a"');
    const e = none(GREEN, null);
    const noLine = toSvg(plus(e, rect(e)), {});
    expect(noLine).not.toContain('stroke=');
    expect(noLine).not.toContain('stroke-width');
  });
});

describe('the text and the brush take the other colour', () => {
  it('ink: the role’s colour, else the other’s, else black', () => {
    expect(inkColour({ primary: PINK, secondary: null }, 'secondary')).toBe(PINK);
    expect(inkColour({ primary: null, secondary: GREEN }, 'primary')).toBe(GREEN);
    expect(inkColour({ primary: PINK, secondary: GREEN }, 'primary')).toBe(PINK);
    expect(inkColour({ primary: null, secondary: null }, 'primary')).toBe(BLACK);
  });

  it('a text is written in the primary when the secondary is none, in black when both are', () => {
    const t = (d: ReturnType<typeof blank>) =>
      makeText(d, { text: 'a', font: 'inter', size: 20, weight: 400, italic: false, align: 'left' }, at).fill;
    expect(t(none(PINK, null))).toBe(PINK);
    expect(t(none(null, null))).toBe(BLACK);
  });
});

describe('recolouring with « Aucune »', () => {
  it('empties a shape’s inside (primary) or takes its outline away (secondary), leaves texts and ink alone', () => {
    const d = withRects(1);
    const id = d.layers[0].id;
    expect(recolour(d, [id], 'primary', null).layers[0]).toMatchObject({ fill: null });
    expect(recolour(d, [id], 'secondary', null).layers[0]).toMatchObject({ stroke: null });
    let e = blank();
    e = plus(e, makeText(e, { text: 'a', font: 'inter', size: 20, weight: 400, italic: false, align: 'left' }, at));
    expect(recolour(e, [e.layers[0].id], 'secondary', null)).toBe(e);
  });

  it('keeps « Aucune » out of the recent colours', () => {
    const d = blank();
    expect(rememberColour(d, null)).toBe(d);
  });
});

describe('the bucket with « Aucune »', () => {
  it('empties the inside, keeps the line, makes the background transparent', () => {
    const d = withRects(1);
    const inside = bucketFill(d, { x: 150, y: 125 }, null);
    expect(inside.layers[0]).toMatchObject({ fill: null, stroke: { width: 2 } });
    expect(bucketFill(d, { x: 700, y: 700 }, null).canvas.background).toBeNull();
  });
});

describe('X and D with « Aucune »', () => {
  it('X swaps a none with a colour', () => {
    const d = swapColours(none(null, GREEN));
    expect(d.palette).toMatchObject({ primary: GREEN, secondary: null });
  });

  it('D, then D, brings back a none', () => {
    const d = none(null, PINK);
    const bw = toggleBlackWhite(d);
    expect(bw.palette).toMatchObject({ primary: BLACK, secondary: WHITE });
    expect(toggleBlackWhite(bw).palette).toMatchObject({ primary: null, secondary: PINK, before: null });
  });
});

describe('projects saved before « Aucune »', () => {
  it('still open, and a document with none colours is valid', () => {
    const d = none(null, null);
    expect(parseDocument(JSON.parse(JSON.stringify(blank()))).ok).toBe(true);
    expect(parseDocument(JSON.parse(JSON.stringify(toggleBlackWhite(d))))).toMatchObject({ ok: true });
    expect(parseDocument(JSON.parse(JSON.stringify(d)))).toMatchObject({ ok: true });
  });
});
