// The image viewer's controls placed at the corners of the picture's largest size (openspec: add-image-viewer): its
// largest size, a small picture's, a portrait's narrower than the controls, the ✕ past the info box.
import { describe, expect, test } from 'vitest';
import { CONTROLS_MIN, maxBox, maxFit, places } from './model';

const near = (a: number, b: number) => expect(Math.abs(a - b)).toBeLessThan(1e-6);

describe('the controls’ places', () => {
  const area = { w: 780, h: 571 },
    box = maxBox(area);
  test('the largest size: upright, as large as the box allows (beyond its own size), centred', () => {
    const f = maxFit({ w: 120, h: 80 }, area);
    near(f.h, box.h);
    near(f.w, (box.h * 120) / 80);
    near(f.x + f.w / 2, area.w / 2);
    expect(f.y).toBe(box.y);
  });
  test('at the corners of the largest size: the ✕ above its top right one, the row under it, as wide', () => {
    const f = maxFit({ w: 1200, h: 800 }, area),
      at = places({ w: 1200, h: 800 }, area);
    expect(f.w).toBeGreaterThan(CONTROLS_MIN);
    expect(at.close).toEqual({ x: f.x + f.w - 32, y: f.y - 8 - 32 });
    expect(at.row).toEqual({ x: f.x, y: f.y + f.h + 8, w: f.w });
  });
  test('a small picture: where its largest size puts them; turning or zooming changes nothing', () => {
    expect(places({ w: 120, h: 80 }, area)).toEqual(places({ w: 1200, h: 800 }, area));
  });
  test('a wide picture: the box as wide as the largest one, the ✕ and the row nearer its middle', () => {
    const at = places({ w: 2000, h: 400 }, area),
      f = maxFit({ w: 2000, h: 400 }, area);
    near(f.w, box.w);
    near(at.row.y, f.y + f.h + 8);
    expect(at.row.y).toBeLessThan(box.y + box.h);
  });
  test('a portrait picture, narrower than the controls: the row at their width, centred on the box', () => {
    const f = maxFit({ w: 600, h: 900 }, area),
      at = places({ w: 600, h: 900 }, area);
    expect(f.w).toBeLessThan(CONTROLS_MIN);
    expect(at.row.w).toBe(CONTROLS_MIN);
    near(at.row.x + at.row.w / 2, f.x + f.w / 2);
    expect(at.close.x).toBe(f.x + f.w - 32);
  });
  test('the controls’ narrowest row: two pills, three round buttons, the gaps (338 px)', () => {
    expect(CONTROLS_MIN).toBe(338);
  });
  test('at 360 px: the row kept in the area', () => {
    const at = places({ w: 600, h: 900 }, { w: 344, h: 500 });
    expect(at.row.w).toBe(328);
    expect(at.row.x).toBe(8);
  });
  test('the ✕ moved right past the info box it would cover', () => {
    const pic = { w: 600, h: 900 },
      narrow = { w: 360, h: 560 },
      alone = places(pic, narrow);
    expect(places(pic, narrow, { right: 100, bottom: 40 }).close).toEqual(alone.close); // beside it: unchanged
    const moved = places(pic, narrow, { right: 300, bottom: 60 }).close;
    expect(moved).toEqual({ x: 308, y: alone.close.y });
  });
});
