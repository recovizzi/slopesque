import { describe, expect, it } from 'vitest';
import { colourParts, formatColour, opaqueHex, parseColour, withAlpha } from './colour.js';
import { makeInk, makeText, makeVector } from './layers.js';
import { BACKGROUNDS, BLACK, blackWhiteOn, QUICK_SWATCHES, RECENT_COLOURS, WHITE } from './palette.js';
import { recolour, rememberColour, setColour, swapColours, toggleBlackWhite } from './ops/paint.js';
import { setLocked } from './ops/layers.js';
import { RgbaSchema } from './schema.js';
import { blank, plus, withRects } from './test-support.js';

const PINK = '#e05a8aff';
const GREEN = '#2fa36bff';

describe('colours', () => {
  it('reads what a person types or pastes', () => {
    expect(parseColour('#ABC')).toBe('#aabbccff');
    expect(parseColour('abcd')).toBe('#aabbccdd');
    expect(parseColour(' #FFCC33 ')).toBe('#ffcc33ff');
    expect(parseColour('#ffcc3380')).toBe('#ffcc3380');
    expect(parseColour('rgb(255, 0, 128)')).toBe('#ff0080ff');
    expect(parseColour('rgba(255,0,0,0.5)')).toBe('#ff000080');
    expect(parseColour('rgb(100% 0% 0% / 50%)')).toBe('#ff000080');
    for (const bad of ['', '#12', '#12345', 'red', 'rgb(300,0,0)', 'rgba(1,2,3,2)', '#ggg'])
      expect(parseColour(bad)).toBeNull();
  });

  it('formats channels, splits them, changes the opacity', () => {
    expect(formatColour({ r: 255.4, g: -3, b: 16, a: 0.5 })).toBe('#ff001080');
    expect(colourParts('#ff001080')).toEqual({ r: 255, g: 0, b: 16, a: 128 / 255 });
    expect(opaqueHex('#ff001080')).toBe('#ff0010');
    expect(withAlpha('#ff0010ff', 0)).toBe('#ff001000');
  });

  it('keeps 16 quick swatches and the five backgrounds as valid data', () => {
    expect(QUICK_SWATCHES).toHaveLength(16);
    expect(new Set(QUICK_SWATCHES).size).toBe(16);
    for (const c of QUICK_SWATCHES) expect(RgbaSchema.safeParse(c).success).toBe(true);
    expect(BACKGROUNDS.map(b => b.key)).toEqual(['white', 'black', 'cream', 'sky', 'transparent']);
    expect(BACKGROUNDS.at(-1)?.colour).toBeNull();
  });
});

describe('the two colours', () => {
  const pinkGreen = () => setColour(setColour(blank(), 'primary', PINK), 'secondary', GREEN);

  it('D, then D: black and white, then the colours before (the button pressed meanwhile)', () => {
    const d = pinkGreen();
    const bw = toggleBlackWhite(d);
    expect(bw.palette).toMatchObject({ primary: BLACK, secondary: WHITE, before: { primary: PINK, secondary: GREEN } });
    expect(blackWhiteOn(bw.palette)).toBe(true);
    const back = toggleBlackWhite(bw);
    expect(back.palette).toMatchObject({ primary: PINK, secondary: GREEN, before: null });
    expect(blackWhiteOn(back.palette)).toBe(false);
  });

  it('D on black and white that is not from D changes nothing; any other change forgets the colours before', () => {
    const bw = setColour(setColour(blank(), 'primary', BLACK), 'secondary', WHITE);
    expect(toggleBlackWhite(bw)).toBe(bw);
    const d = toggleBlackWhite(pinkGreen());
    expect(setColour(d, 'primary', PINK).palette.before).toBeNull();
    expect(swapColours(d).palette.before).toBeNull();
  });

  it('X swaps them; setting the same colour changes nothing', () => {
    const d = pinkGreen();
    expect(swapColours(d).palette).toMatchObject({ primary: GREEN, secondary: PINK });
    expect(setColour(d, 'primary', PINK)).toBe(d);
  });

  it('keeps the 8 last colours, the most recent first, without duplicates', () => {
    let d = blank();
    for (const c of QUICK_SWATCHES.slice(0, 10)) d = rememberColour(d, c);
    expect(d.palette.recent).toHaveLength(RECENT_COLOURS);
    expect(d.palette.recent[0]).toBe(QUICK_SWATCHES[9]);
    const again = rememberColour(d, QUICK_SWATCHES[5]);
    expect(again.palette.recent[0]).toBe(QUICK_SWATCHES[5]);
    expect(new Set(again.palette.recent).size).toBe(RECENT_COLOURS);
    expect(rememberColour(again, QUICK_SWATCHES[5])).toBe(again);
  });
});

describe('recolour', () => {
  it('follows the rule per kind: shape fill primary, outline secondary; text secondary; ink primary', () => {
    let d = withRects(1);
    d = plus(
      d,
      makeText(d, { text: 'a', font: 'inter', size: 20, weight: 400, italic: false, align: 'left' }, { x: 0, y: 0 }),
    );
    const ink = makeInk(d, { x: 0, y: 0 });
    d = plus(d, {
      ...ink,
      strokes: [{ id: 's', pts: [0, 0, 1, 1], size: 4, colour: GREEN, smoothing: 0.5, thinning: 0.5 }],
    });
    const ids = d.layers.map(l => l.id);
    const p = recolour(d, ids, 'primary', PINK);
    expect(p.layers[0]).toMatchObject({ fill: PINK, stroke: { paint: d.palette.secondary } });
    expect(p.layers[1]).toBe(d.layers[1]);
    expect(p.layers[2].kind === 'ink' && p.layers[2].strokes[0].colour).toBe(PINK);
    const s = recolour(d, ids, 'secondary', PINK);
    expect(s.layers[0]).toMatchObject({ fill: d.palette.primary, stroke: { paint: PINK } });
    expect(s.layers[1]).toMatchObject({ fill: PINK });
    expect(s.layers[2]).toBe(d.layers[2]);
  });

  it('recolours a vector’s paths, leaves a missing paint missing, a locked layer and an unchanged doc alone', () => {
    let d = blank();
    const path = {
      id: 'p',
      subpaths: [],
      fill: null,
      stroke: { paint: GREEN, width: 2, join: 'round' as const, cap: 'round' as const },
      rule: 'nonzero' as const,
    };
    d = plus(d, makeVector(d, [path], { x: 0, y: 0 }));
    const v = recolour(d, [d.layers[0].id], 'primary', PINK);
    expect(v).toBe(d);
    const w = recolour(d, [d.layers[0].id], 'secondary', PINK);
    expect(w.layers[0].kind === 'vector' && w.layers[0].items[0].stroke?.paint).toBe(PINK);
    const locked = setLocked(d, d.layers[0].id, true);
    expect(recolour(locked, [d.layers[0].id], 'secondary', PINK)).toBe(locked);
  });
});
