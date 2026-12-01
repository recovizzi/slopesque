// The image viewer's controls placed from the reference box (openspec: add-image-viewer): a landscape box that depends
// on the window only — the same places for a portrait, a landscape and a small picture —, the ✕ above its top right
// corner (past the info box), the actions under its bottom right one, the pills' column on the left edge.
import { describe, expect, test } from 'vitest';
import { ACTIONS, COLUMN, maxBox, places, reference, REFERENCE_RATIO } from './model';

const near = (a: number, b: number) => expect(Math.abs(a - b)).toBeLessThan(1e-6);
const inArea = (at: ReturnType<typeof places>, area: { w: number; h: number }) => {
  const fits = (x: number, y: number, w: number, h: number) => x >= 0 && y >= 0 && x + w <= area.w && y + h <= area.h;
  return (
    fits(at.close.x, at.close.y, 32, 32) &&
    fits(at.actions.x, at.actions.y, ACTIONS, 32) &&
    fits(at.pills.x, at.pills.y, 38, COLUMN)
  );
};

describe('the reference box', () => {
  test('the usual window (wider than 3:2): its full height at 3:2, centred', () => {
    const area = { w: 780, h: 571 },
      box = maxBox(area),
      r = reference(area);
    near(r.h, box.h);
    near(r.w, box.h * REFERENCE_RATIO);
    near(r.x + r.w / 2, area.w / 2);
    expect(r.y).toBe(box.y);
  });
  test('a narrow or tall window: the largest box’s full width at 3:2, centred in it', () => {
    const area = { w: 344, h: 640 },
      box = maxBox(area),
      r = reference(area);
    near(r.w, box.w);
    near(r.h, box.w / REFERENCE_RATIO);
    near(r.y + r.h / 2, box.y + box.h / 2);
  });
});

describe('the controls’ places', () => {
  const area = { w: 780, h: 571 };
  test('the ✕ above the box’s top right corner, the actions under its bottom right one, the pills on the left edge', () => {
    const r = reference(area),
      at = places(area);
    expect(at.close).toEqual({ x: r.x + r.w - 32, y: r.y - 8 - 32 });
    expect(at.actions).toEqual({ x: r.x + r.w - ACTIONS, y: r.y + r.h + 8 });
    expect(at.pills.x).toBe(8);
    near(at.pills.y + COLUMN / 2, r.y + r.h / 2);
  });
  test('they depend on the window only: the picture (portrait, landscape, small) changes nothing', () => {
    // places takes no picture: the same call for 600 × 900, 1200 × 800 and 120 × 80
    expect(places(area)).toEqual(places({ ...area }));
  });
  test('the column keeps off the picture’s box: left of the box at every usual width', () => {
    for (const w of [344, 560, 780, 1100]) {
      const at = places({ w, h: 571 });
      expect(at.pills.x + 38).toBeLessThanOrEqual(reference({ w, h: 571 }).x);
    }
  });
  test('at 360 px: everything inside the area', () => {
    for (const a of [
      { w: 344, h: 500 },
      { w: 344, h: 640 },
      { w: 344, h: 400 },
    ])
      expect(inArea(places(a), a)).toBe(true);
  });
  test('the ✕ moved right past the info box it would cover', () => {
    const narrow = { w: 360, h: 560 },
      alone = places(narrow);
    expect(places(narrow, { right: 100, bottom: 20 }).close).toEqual(alone.close); // beside it: unchanged
    const moved = places(narrow, { right: 300, bottom: 140 });
    expect(moved.close).toEqual({ x: 308, y: alone.close.y });
  });
  test('the column moved down under the info box it would cover', () => {
    const tall = { w: 780, h: 571 },
      at = places(tall, { right: 300, bottom: 260 });
    expect(at.pills.y).toBe(268);
    expect(places(tall, { right: 300, bottom: 40 }).pills).toEqual(places(tall).pills);
  });
});
