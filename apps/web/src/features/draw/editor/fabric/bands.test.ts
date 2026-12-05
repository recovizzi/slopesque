// The static bands of a frame: runs of the steps drawn the same on every frame (a level's own layers) and of those
// computed for the frame (an animated layer's cell, a composition); none when a step reads what lies under it.
import { levelRecipe, makeShape, makeZone, type DrawDocument } from '@slopesque/draw';
import { describe, expect, test } from 'vitest';
import { animatedDoc } from '../test/anim';
import { plus } from '../test/docs';
import { composed } from '../test/levels';
import { bandKey, bandsOf } from './bands';
import { bucketOf } from './comps';

function scene(): DrawDocument {
  let d = animatedDoc(3); // its « Animation » layer: a cell on each frame
  d = plus(d, makeShape(d, { shape: 'rect', w: 100, h: 50, strokeWidth: 2 }, { x: 100, y: 100 }));
  d = plus(d, makeShape(d, { shape: 'ellipse', w: 60, h: 60, strokeWidth: 0 }, { x: 300, y: 100 }));
  return d;
}

describe('bandsOf', () => {
  test('the cell, then the level’s two shapes in one still band; the same key for the same layers', () => {
    const d = scene();
    const bands = bandsOf(d, levelRecipe(d, 0).steps)!;
    expect(bands.map(b => [b.still, b.steps.length])).toEqual([
      [false, 1],
      [true, 2],
    ]);
    const again = bandsOf(d, levelRecipe(d, 1).steps)!;
    expect(bandKey(again[1], 'x')).toBe(bandKey(bands[1], 'x'));
    expect(bandKey(bands[1], 'y')).not.toBe(bandKey(bands[1], 'x'));
  });

  test('a composition is drawn for its frame; a blurring zone keeps the frame whole', () => {
    const d = scene();
    const { doc } = composed(d, [], [d.layers[1].id]);
    expect(bandsOf(doc, levelRecipe(doc, 0).steps)!.map(b => b.still)).toEqual([false, true]);
    const zoned = plus(d, makeZone(d, { shape: 'rect', w: 50, h: 50, mode: 'blur', amount: 8 }, { x: 10, y: 10 }));
    expect(bandsOf(zoned, levelRecipe(zoned, 0).steps)).toBeNull();
  });
});

describe('bucketOf', () => {
  test('the power of two at or above the scale (a hair of tolerance), under 4096 px', () => {
    expect(bucketOf(1, { w: 100, h: 100 })).toBe(1);
    expect(bucketOf(1.004, { w: 100, h: 100 })).toBe(1);
    expect(bucketOf(1.3, { w: 100, h: 100 })).toBe(2);
    expect(bucketOf(0.3, { w: 100, h: 100 })).toBe(0.5);
    expect(bucketOf(4, { w: 2000, h: 500 })).toBe(2);
    expect(bucketOf(0, { w: 10, h: 10 })).toBe(1 / 64);
  });
});
