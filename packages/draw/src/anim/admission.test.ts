import { describe, expect, it } from 'vitest';
import { ANIM_LIMITS } from '../profile.js';
import { admitAnimation, alternateFrames, reduceAnimation, type AnimInfo } from './admission.js';

const info = (w: number, h: number, n: number, ms = 40): AnimInfo => ({ w, h, delays: Array(n).fill(ms) });
const figures = (p: { figures: { w: number; h: number; frames: number; ms: number } }) => p.figures;

describe('admitting an imported animation', () => {
  it('lets a small one in, its delays read as browsers show them', () => {
    const r = admitAnimation({ w: 480, h: 270, delays: [0, 10, 15, 80] }, ANIM_LIMITS, false);
    expect(r).toEqual({
      fits: true,
      figures: { w: 480, h: 270, frames: 4, ms: 300 },
      kept: [
        { index: 0, ms: 100 },
        { index: 1, ms: 100 },
        { index: 2, ms: 20 },
        { index: 3, ms: 80 },
      ],
    });
  });

  it('a GIF too long (« 212 images, 640 × 360 → 150 images, 640 × 360 »): what is over, then four plans', () => {
    const r = admitAnimation(info(640, 360, 212), ANIM_LIMITS, false);
    if (r.fits) throw new Error('fits');
    expect(r.over).toEqual(['frames', 'pixels']);
    expect(r.figures).toEqual({ w: 640, h: 360, frames: 212, ms: 8480 });
    expect(r.plans.map(p => p.choice)).toEqual([
      { resize: true, alternate: false },
      { resize: true, alternate: true },
      { resize: false, alternate: false },
      { resize: false, alternate: true },
    ]);
    const [size, both, cut, alternate] = r.plans;
    expect(figures(size)).toEqual({ w: 640, h: 360, frames: 150, ms: 6000 });
    expect(size.cut).toBe(150);
    expect(size.kept.at(-1)).toEqual({ index: 149, ms: 40 });
    expect(figures(both)).toEqual({ w: 640, h: 360, frames: 106, ms: 8480 });
    expect(both.cut).toBeNull();
    expect(both.kept.slice(0, 2)).toEqual([
      { index: 0, ms: 80 },
      { index: 2, ms: 80 },
    ]);
    expect(figures(cut)).toEqual(figures(size));
    expect(figures(alternate)).toEqual(figures(both));
  });

  it('reduces the size to hold the pixels (half of them on a modest device), the side always brought to 800', () => {
    const r = admitAnimation(info(640, 360, 150), ANIM_LIMITS, true);
    if (r.fits) throw new Error('fits');
    expect(r.over).toEqual(['pixels']);
    expect(figures(r.plans[0])).toEqual({ w: 486, h: 273, frames: 150, ms: 6000 });
    expect(r.plans[0].cut).toBeNull();
    expect(486 * 273 * 150).toBeLessThanOrEqual(ANIM_LIMITS.modestPixels);
    const big = admitAnimation(info(1600, 900, 200, 50), ANIM_LIMITS, false);
    if (big.fits) throw new Error('fits');
    expect(big.over).toEqual(['side', 'frames', 'pixels']);
    const [size, both, cut, alternate] = big.plans;
    expect(figures(size)).toEqual({ w: 688, h: 387, frames: 150, ms: 7500 });
    expect(figures(both)).toEqual({ w: 800, h: 450, frames: 100, ms: 10_000 });
    expect(figures(cut)).toEqual({ w: 800, h: 450, frames: 111, ms: 5550 });
    expect(figures(alternate)).toEqual({ w: 800, h: 450, frames: 100, ms: 10_000 });
  });

  it('never reduces below 320 px (a smaller one never enlarged), and cuts what still does not fit', () => {
    const tight = { ...ANIM_LIMITS, pixels: 1_000_000 };
    const p = reduceAnimation(info(640, 640, 10), { resize: true, alternate: false }, tight, false);
    expect(figures(p)).toEqual({ w: 320, h: 320, frames: 9, ms: 360 });
    expect(p.cut).toBe(9);
    const tiny = reduceAnimation(info(100, 50, 300), { resize: true, alternate: false }, tight, false);
    expect(figures(tiny)).toEqual({ w: 100, h: 50, frames: 150, ms: 6000 });
  });

  it('cuts after the length; one frame in two keeps the speed', () => {
    const r = admitAnimation(info(320, 240, 300, 100), ANIM_LIMITS, false);
    if (r.fits) throw new Error('fits');
    expect(r.over).toEqual(['frames', 'ms']);
    expect(figures(r.plans[0])).toMatchObject({ frames: 150, ms: 15_000 });
    expect(figures(r.plans[1])).toMatchObject({ frames: 100, ms: 20_000 });
    expect(r.plans[1].cut).toBe(100);
    expect(
      alternateFrames(
        [9000, 2000, 30].map((ms, index) => ({ index, ms })),
        ANIM_LIMITS,
      ),
    ).toEqual([
      { index: 0, ms: 10_000 },
      { index: 2, ms: 30 },
    ]);
  });
});
