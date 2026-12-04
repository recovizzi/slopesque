// @vitest-environment happy-dom
// A layer's transform on its object, both ways, and the view's fit and the still's box (pure).
import { Rect } from 'fabric';
import { describe, expect, test } from 'vitest';
import { FULL_PROFILE, setFormat, translateLayers, type Transform } from '@slopesque/draw';
import { blank, withRects } from '../test/docs';
import { place, readTransform } from './place';
import { stillBox, stillScale } from './renderer';
import { fitTransform, MAX_ZOOM } from './view';

const T: Transform = {
  x: 200,
  y: 120,
  rotation: 30,
  scaleX: 1.5,
  scaleY: 0.5,
  flipX: false,
  flipY: true,
  lockRatio: false,
};

describe('place and readTransform', () => {
  test('give back the transform, whatever the object’s centre', () => {
    for (const centre of [
      { x: 0, y: 0 },
      { x: 40, y: -25 },
    ]) {
      const obj = new Rect({ width: 80, height: 40 });
      place(obj, T, centre);
      const back = readTransform(obj, T, centre);
      for (const k of ['x', 'y', 'rotation', 'scaleX', 'scaleY'] as const) expect(back[k]).toBeCloseTo(T[k], 5);
      expect(back.flipY).toBe(true);
    }
  });

  test('a moved object reads as a moved layer', () => {
    const obj = new Rect({ width: 10, height: 10 });
    place(obj, T, { x: 0, y: 0 });
    obj.set({ left: (obj.left ?? 0) + 15, angle: 45 });
    const back = readTransform(obj, T, { x: 0, y: 0 });
    expect(back.x).toBeCloseTo(215);
    expect(back.rotation).toBeCloseTo(45);
  });
});

describe('the view’s fit', () => {
  test('the board as large as it fits, centred in the frame', () => {
    const f = fitTransform({ width: 1000, height: 500 }, { x: 50, y: 40, w: 524, h: 400 });
    expect(f.zoom).toBeCloseTo(0.5);
    expect(f.x).toBeCloseTo(50 + (524 - 500) / 2);
    expect(f.y).toBeCloseTo(40 + (400 - 250) / 2);
  });

  test('a small board is never enlarged past its limit', () => {
    expect(fitTransform({ width: 10, height: 10 }, { x: 0, y: 0, w: 2000, h: 2000 }).zoom).toBeLessThan(MAX_ZOOM);
    expect(fitTransform({ width: 10, height: 10 }, { x: 0, y: 0, w: 2000, h: 2000 }).zoom).toBe(4);
  });
});

describe('the still’s box', () => {
  test('« Libre » is cropped to its content; a format keeps its board', () => {
    const doc = withRects(2);
    const box = stillBox(doc);
    expect(box.w).toBeLessThan(doc.canvas.width);
    expect(box.x).toBeGreaterThan(0);
    const square = setFormat(doc, 'square', FULL_PROFILE);
    expect(stillBox(square)).toEqual({ x: 0, y: 0, w: square.canvas.width, h: square.canvas.height });
    expect(stillBox(blank())).toEqual({ x: 0, y: 0, w: blank().canvas.width, h: blank().canvas.height });
  });

  test('« Libre »’s crop stays on the board, in whole pixels', () => {
    const doc = withRects(1); // 100 × 50 (and its outline) around (100, 100)
    const box = stillBox(doc);
    expect([box.x, box.y, box.w, box.h].every(Number.isInteger)).toBe(true);
    const past = translateLayers(doc, [doc.layers[0].id], -80, 0); // its left half past the board's left edge
    expect(stillBox(past).x).toBe(0);
    const away = translateLayers(doc, [doc.layers[0].id], -500, 0); // entirely off the board
    expect(stillBox(away)).toEqual({ x: 0, y: 0, w: doc.canvas.width, h: doc.canvas.height });
  });

  test('its longest side brought to maxSide, never enlarged', () => {
    expect(stillScale({ x: 0, y: 0, w: 2000, h: 1000 }, 500)).toBe(0.25);
    expect(stillScale({ x: 0, y: 0, w: 200, h: 100 }, 500)).toBe(1);
    expect(stillScale({ x: 0, y: 0, w: 200, h: 100 }, null)).toBe(1);
  });
});
