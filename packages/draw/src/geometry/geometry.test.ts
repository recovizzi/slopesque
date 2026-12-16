import { describe, expect, it } from 'vitest';
import { makeImage, makeInk, makeShape, makeText } from '../layers.js';
import { blank, blob, plus } from '../test-support.js';
import type { Layer, Pt, Rect } from '../types.js';
import { contentBounds, layerBounds, layerCorners, localBounds, unionRects } from './bounds.js';
import { containImage, fitImage, freeSizeFor, growFree, rotatedSize } from './fit.js';
import {
  invertMatrix,
  layerMatrix,
  multiplyMatrix,
  toCanvas,
  toLocal,
  transformAt,
  IDENTITY_MATRIX,
} from './matrix.js';

const close = (a: Pt, b: Pt) => {
  expect(a.x).toBeCloseTo(b.x, 6);
  expect(a.y).toBeCloseTo(b.y, 6);
};
const closeRect = (a: Rect | null, b: Rect) => {
  expect(a).not.toBeNull();
  for (const k of ['x', 'y', 'w', 'h'] as const) expect(a![k]).toBeCloseTo(b[k], 4);
};
const rect = (w: number, h: number, t: Partial<Layer['t']> = {}) => {
  const d = blank();
  const l = makeShape(d, { shape: 'rect', w, h, strokeWidth: 0 }, { x: 100, y: 50, ...t });
  return l;
};

describe('transforms', () => {
  it('maps the local plane to the canvas around the centre: rotate, scale, flip; and back', () => {
    const t = { ...transformAt(100, 50), rotation: 90, scaleX: 2, scaleY: 3 };
    close(toCanvas(t, { x: 10, y: 0 }), { x: 100, y: 70 });
    close(toCanvas(t, { x: 0, y: 10 }), { x: 70, y: 50 });
    const flipped = { ...transformAt(0, 0), flipX: true };
    close(toCanvas(flipped, { x: 5, y: 7 }), { x: -5, y: 7 });
    const any = { ...transformAt(13, -4), rotation: 33, scaleX: 1.7, scaleY: 0.4, flipY: true };
    for (const p of [
      { x: 3, y: 9 },
      { x: -120, y: 44.5 },
    ])
      close(toLocal(any, toCanvas(any, p)), p);
    const m = layerMatrix(any);
    expect(multiplyMatrix(m, invertMatrix(m)).map(v => Math.round(v * 1e9) / 1e9)).toEqual([...IDENTITY_MATRIX]);
  });
});

describe('bounds', () => {
  it('a rectangle turned by 90° swaps its box; corners follow the rotation', () => {
    closeRect(localBounds(rect(100, 40)), { x: -50, y: -20, w: 100, h: 40 });
    closeRect(layerBounds(rect(100, 40, { rotation: 90 })), { x: 80, y: 0, w: 40, h: 100 });
    const corners = layerCorners(rect(100, 40, { rotation: 90 }))!;
    close(corners[0], { x: 120, y: 0 });
    close(corners[2], { x: 80, y: 100 });
    const flipped = layerCorners(rect(100, 40, { flipX: true }))!;
    close(flipped[0], { x: 150, y: 30 });
  });

  it('measures a turned ellipse exactly (its curve, not its box), and adds half the outline', () => {
    const d = blank();
    const e = makeShape(d, { shape: 'ellipse', w: 200, h: 100, strokeWidth: 0 }, { x: 0, y: 0, rotation: 45 });
    const r = layerBounds(e)!;
    // the exact half-width of an ellipse turned 45°: sqrt((a² + b²) / 2)
    expect(r.w / 2).toBeCloseTo(Math.sqrt((100 ** 2 + 50 ** 2) / 2), 0);
    expect(r.w / 2).toBeLessThan(Math.hypot(100, 50) * Math.SQRT1_2 + 1);
    const stroked = makeShape(d, { shape: 'rect', w: 100, h: 40, strokeWidth: 10 }, { x: 0, y: 0, scaleX: 2 });
    closeRect(layerBounds(stroked), { x: -110, y: -30, w: 220, h: 60 });
  });

  it('boxes ink strokes by their outline (within their points and size), images by their crop, texts by the measure given', () => {
    const d = blank();
    const ink = {
      ...makeInk(d, { x: 10, y: 10 }),
      strokes: [{ id: 's', pts: [0, 0, 20, 10], size: 4, colour: '#000000ff', smoothing: 0.5, thinning: 0.5 }],
    };
    const r = layerBounds(ink)!;
    expect(r.x).toBeGreaterThanOrEqual(8 - 1e-6);
    expect(r.y).toBeGreaterThanOrEqual(8 - 1e-6);
    expect(r.x + r.w).toBeLessThanOrEqual(32 + 1e-6);
    expect(r.y + r.h).toBeLessThanOrEqual(22 + 1e-6);
    expect(r.w).toBeGreaterThan(20);
    expect(localBounds(makeInk(d, { x: 0, y: 0 }))).toBeNull();
    const img = {
      ...makeImage(d, { asset: blob('a'), w: 400, h: 300 }, { x: 0, y: 0 }),
      crop: { x: 0, y: 0, w: 100, h: 50 },
    };
    closeRect(localBounds(img), { x: -50, y: -25, w: 100, h: 50 });
    const text = makeText(
      d,
      { text: 'ab\ncd', font: 'inter', size: 10, weight: 400, italic: false, align: 'left' },
      { x: 0, y: 0 },
    );
    closeRect(
      localBounds(text, () => ({ w: 30, h: 24 })),
      { x: -15, y: -12, w: 30, h: 24 },
    );
    expect(localBounds(text)!.h).toBeCloseTo(2 * 10 * 1.16);
  });

  it('the content box covers shown layers in whole pixels; nothing shown: null', () => {
    let d = blank();
    expect(contentBounds(d)).toBeNull();
    d = plus(d, makeShape(d, { shape: 'rect', w: 10.5, h: 10, strokeWidth: 0 }, { x: 0.2, y: 0 }));
    d = plus(d, { ...makeShape(d, { shape: 'rect', w: 10, h: 10, strokeWidth: 0 }, { x: 900, y: 900 }), hidden: true });
    expect(contentBounds(d)).toEqual({ x: -6, y: -5, w: 12, h: 10 });
    expect(unionRects([null, null])).toBeNull();
  });
});

describe('fitting and « Libre »', () => {
  it('turns a size by quarters exactly, and by any angle', () => {
    expect(rotatedSize({ width: 30, height: 10 }, 90)).toEqual({ width: 10, height: 30 });
    expect(rotatedSize({ width: 30, height: 10 }, -180)).toEqual({ width: 30, height: 10 });
    const r = rotatedSize({ width: 10, height: 10 }, 45);
    expect(r.width).toBeCloseTo(10 * Math.SQRT2);
  });

  it('contains an image, centred, as large as possible, with the viewer’s angle', () => {
    expect(containImage({ width: 640, height: 480 }, { width: 1024, height: 1024 }, 0)).toEqual({
      x: 512,
      y: 512,
      rotation: 0,
      scale: 1.6,
    });
    const turned = containImage({ width: 960, height: 640 }, { width: 1024, height: 768 }, 90);
    expect(turned.scale).toBeCloseTo(768 / 960);
    const tilted = containImage({ width: 100, height: 100 }, { width: 100, height: 100 }, 45);
    expect(tilted.scale).toBeCloseTo(1 / Math.SQRT2);
  });

  it('covers the canvas (an image inserted), or takes a third of its shorter side (a sticker), ratio kept', () => {
    const page = { width: 2000, height: 3000 };
    expect(fitImage({ width: 400, height: 300 }, page, 0, 'cover')).toEqual({
      x: 1000,
      y: 1500,
      rotation: 0,
      scale: 10,
    });
    expect(fitImage({ width: 400, height: 300 }, page, 90, 'cover').scale).toBeCloseTo(3000 / 400);
    expect(fitImage({ width: 400, height: 300 }, page, 0, 'third').scale).toBeCloseTo(2000 / 3 / 400);
    expect(fitImage({ width: 300, height: 600 }, page, 90, 'third').scale).toBeCloseTo(2000 / 3 / 600);
    expect(fitImage({ width: 640, height: 480 }, { width: 1024, height: 1024 }, 0, 'contain')).toEqual(
      containImage({ width: 640, height: 480 }, { width: 1024, height: 1024 }, 0),
    );
  });

  it('gives « Libre » the picture’s turned size, 2048 at most', () => {
    expect(freeSizeFor({ width: 640, height: 960 }, 90, 2048)).toEqual({ width: 960, height: 640 });
    expect(freeSizeFor({ width: 4096, height: 1024 }, 0, 2048)).toEqual({ width: 2048, height: 512 });
  });

  it('grows to the right, to the left with a shift, never past the side; fits: null', () => {
    const c = { width: 1024, height: 768 };
    expect(growFree(c, { x: 10, y: 10, w: 100, h: 100 }, 2048)).toBeNull();
    expect(growFree(c, { x: 900, y: 0, w: 300, h: 100 }, 2048)).toEqual({ width: 1200, height: 768, dx: 0, dy: 0 });
    expect(growFree(c, { x: -50.5, y: -10, w: 100, h: 100 }, 2048)).toEqual({
      width: 1075,
      height: 778,
      dx: 51,
      dy: 10,
    });
    expect(growFree(c, { x: 0, y: 0, w: 5000, h: 10 }, 2048)).toEqual({ width: 2048, height: 768, dx: 0, dy: 0 });
    const both = growFree(c, { x: -3000, y: 0, w: 3000 + 1024 + 1000, h: 10 }, 2048)!;
    expect(both.width).toBe(2048);
    expect(both.dx).toBe(Math.floor((1024 * 3000) / 4000));
    expect(growFree({ width: 2048, height: 10 }, { x: 0, y: 0, w: 3000, h: 10 }, 2048)).toBeNull();
  });
});
