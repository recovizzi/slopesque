import { describe, expect, it } from 'vitest';
import { DEFAULT_PRESET } from '../preset.js';
import { dims } from '../test-support.js';
import * as flip from '../turns/flipper.js';
import { flipSettings } from '../turns/settings.js';
import { followBox, groundBox } from './rig.js';

const d = dims(6);
const s = flipSettings(d, DEFAULT_PRESET.curl, false);

/** The flipper from `left`, a leaf turned in `dir`, stopped at each progress asked. */
function along(left: number, dir: 1 | -1, at: number[]) {
  let f = flip.requestTurn(flip.newFlipper(left), s, dir);
  const out: { p: number; f: flip.Flipper }[] = [];
  for (let i = 0; i < 2000 && out.length < at.length; i++) {
    f = flip.stepFlipper(f, s, 4).flipper;
    const t = f.turns[0];
    if (t && flip.turnProgress(t) >= at[out.length]!) out.push({ p: flip.turnProgress(t), f });
  }
  return out;
}

describe('the shadow’s footprint', () => {
  it('the cover opening: nothing on the left until it passes upright, then its edge straight down', () => {
    const [quarter, half, late] = along(0, 1, [0.25, 0.48, 0.75]);
    expect(groundBox(d, quarter!.f).x0).toBe(0);
    expect(groundBox(d, half!.f).x0).toBeCloseTo(0, 1);
    expect(groundBox(d, late!.f).x0).toBeCloseTo(d.boardW * Math.cos(Math.PI * late!.p), 6);
    // the camera's box moves along the turn's curve, as before
    expect(followBox(d, quarter!.f, false, 'right').x0).toBeLessThan(0);
  });

  it('the cover closing: its board leaves the ground from the start, edge straight down', () => {
    const [quarter, late] = along(1, -1, [0.25, 0.75]);
    expect(groundBox(d, quarter!.f).x0).toBeCloseTo(-d.boardW * Math.cos(Math.PI * quarter!.p), 6);
    expect(groundBox(d, late!.f).x0).toBe(0);
  });

  it('a page turned inside the book: the whole spread, all along', () => {
    for (const { f } of along(3, 1, [0.2, 0.5, 0.8])) expect(groundBox(d, f)).toEqual(groundBox(d, flip.newFlipper(3)));
  });
});
