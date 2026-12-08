// @ts-check
// The floating panel's box (src/panel-box.js): its first place, fitted to the window, kept size, the grips' drag.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { GAP, MIN_SIZE, dragBox, fitBox, initialBox, keptSize } from '../src/panel-box.js';

const view = { w: 1280, h: 800 };

describe('panel box', () => {
  it('opens at 780 × 620 in the top right corner, 12 px from the edges', () => {
    assert.deepEqual(initialBox(1280), { w: 780, h: 620, x: 1280 - 780 - 12, y: 12 });
  });

  it('fits the window: no larger than it allows, no smaller than the minimum, its left edge inside', () => {
    assert.deepEqual(fitBox(initialBox(1280), view), initialBox(1280));
    // a narrow, short window: the size shrinks to it
    assert.deepEqual(fitBox(initialBox(1280), { w: 600, h: 500 }), { w: 576, h: 476, x: GAP, y: GAP });
    // smaller than the minimum: the minimum, at the left margin
    assert.deepEqual(fitBox(initialBox(1280), { w: 300, h: 300 }), { ...MIN_SIZE, x: GAP, y: GAP });
    // its right edge past the window: moved back in
    assert.deepEqual(fitBox({ w: 400, h: 500, x: 1100, y: 40 }, view), { w: 400, h: 500, x: 1280 - 400 - GAP, y: 40 });
  });

  it('takes the kept size with its right edge where it was', () => {
    const box = initialBox(1280);
    const kept = keptSize(box, { w: 500, h: 450 });
    assert.deepEqual(kept, { w: 500, h: 450, x: box.x + box.w - 500, y: box.y });
    assert.equal(kept.x + kept.w, box.x + box.w);
  });

  it('grows by the right grip from the left edge, and by the left grip from the right edge', () => {
    const start = { w: 600, h: 500, x: 400, y: 12 };
    assert.deepEqual(dragBox(start, 1, 50, 30, 1280), { w: 650, h: 530, x: 400, y: 12 });
    assert.deepEqual(dragBox(start, -1, -50, 30, 1280), { w: 650, h: 530, x: 350, y: 12 });
  });

  it('never drags the left edge past the margin, nor the width under the minimum', () => {
    const start = { w: 600, h: 500, x: 400, y: 12 };
    assert.deepEqual(dragBox(start, -1, -1000, 0, 1280), { w: 400 + 600 - GAP, h: 500, x: GAP, y: 12 });
    assert.deepEqual(dragBox(start, 1, -1000, 0, 1280), { w: MIN_SIZE.w, h: 500, x: 400, y: 12 });
    assert.deepEqual(dragBox(start, -1, 1000, 0, 1280), { w: MIN_SIZE.w, h: 500, x: 400 + 600 - MIN_SIZE.w, y: 12 });
  });
});
