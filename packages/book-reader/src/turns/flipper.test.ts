import { describe, expect, it } from 'vitest';
import { dims, settings } from '../test-support.js';
import {
  cancelDrag,
  caughtUp,
  dragTo,
  flipperIdle,
  newFlipper,
  peel,
  release,
  requestTurn,
  shownPosition,
  startDrag,
  stepFlipper,
  type FlipEvent,
  type Flipper,
} from './flipper.js';

const d = dims(6);
const s = settings(d);

function runFor(f: Flipper, ms: number, check?: (f: Flipper) => void): { f: Flipper; events: FlipEvent[] } {
  const events: FlipEvent[] = [];
  for (let t = 0; t < ms; t += 16) {
    const out = stepFlipper(f, s, 16);
    f = out.flipper;
    events.push(...out.events);
    check?.(f);
  }
  return { f, events };
}

describe('the leaves in motion', () => {
  it('a click turns a leaf in 900 ms: its half changes the spread, then it lands', () => {
    const f = requestTurn(newFlipper(2), s, 1);
    expect(f.turns).toHaveLength(1);
    const half = runFor(f, 450);
    expect(shownPosition(half.f)).toBe(3);
    const done = runFor(half.f, 500);
    expect(done.f.left).toBe(3);
    expect(flipperIdle(done.f)).toBe(true);
    expect([...half.events, ...done.events].map(e => e.type)).toEqual(['half', 'land']);
  });

  it('no turn past the covers', () => {
    expect(requestTurn(newFlipper(d.leaves), s, 1).turns).toHaveLength(0);
    expect(requestTurn(newFlipper(0), s, -1).turns).toHaveLength(0);
  });

  it('five quick turns: never more than 3 leaves at once, five spreads further in the end', () => {
    let f = newFlipper(1);
    for (let i = 0; i < 5; i++) f = requestTurn(f, s, 1);
    let most = 0;
    const out = runFor(f, 4000, g => (most = Math.max(most, g.turns.length)));
    expect(most).toBeLessThanOrEqual(3);
    expect(out.f.left).toBe(6);
  });

  it('let go before its half, slowly, a leaf comes back; flicked, it turns', () => {
    let f = startDrag(newFlipper(2), s, 1, { x: d.W, y: d.H / 2 });
    f = dragTo(f, { x: d.W * 0.4, y: d.H / 2 });
    const back = runFor(release(f, s, { x: 0, y: 0 }), 2000);
    expect(back.f.left).toBe(2);
    expect(back.events.at(-1)?.type).toBe('back');
    const fast = runFor(release(f, s, { x: -d.W * 2, y: 0 }), 2000);
    expect(fast.f.left).toBe(3);
  });

  it('a held leaf follows the hand smoothly: a jump of the hand is caught up over a few frames', () => {
    let f = startDrag(newFlipper(2), s, 1, { x: d.W, y: d.H / 2 });
    f = dragTo(f, { x: d.W * 0.5, y: d.H / 2 });
    const xs: number[] = [];
    f = runFor(f, 600, g => xs.push(g.turns[0]!.T.x)).f;
    // never at once, never past the hand, no step larger than a fifth of the way
    expect(xs[0]).toBeGreaterThan(d.W * 0.8);
    xs.forEach((x, i) => {
      expect(x).toBeGreaterThanOrEqual(d.W * 0.5 - 1e-9);
      if (i) expect(xs[i - 1]! - x).toBeLessThan(d.W * 0.1);
    });
    expect(caughtUp(f.turns[0]!)).toBe(true);
    expect(f.turns[0]!.T.x).toBeCloseTo(d.W * 0.5, 2);
  });

  it('a held leaf given up comes back', () => {
    let f = startDrag(newFlipper(2), s, 1, { x: d.W, y: d.H / 2 });
    f = dragTo(f, { x: -d.W * 0.6, y: d.H / 2 });
    expect(runFor(cancelDrag(f, s), 2000).f.left).toBe(2);
  });

  it('a hand cannot take a leaf while others move', () => {
    const f = requestTurn(newFlipper(2), s, 1);
    expect(startDrag(f, s, 1, { x: d.W, y: 1 })).toBe(f);
  });

  it('a corner under the mouse lifts, then lies down again', () => {
    let f = peel(newFlipper(2), s, { dir: 1, corner: { x: d.W, y: d.H } });
    f = runFor(f, s.hoverMs + 50).f;
    const lifted = f.turns[0]!;
    expect(lifted.T.x).toBeLessThan(d.W);
    expect(shownPosition(f)).toBe(2);
    f = runFor(peel(f, s, null), s.hoverMs + 50).f;
    expect(flipperIdle(f)).toBe(true);
  });

  it('a turn from the other side waits in the queue', () => {
    let f = requestTurn(newFlipper(3), s, 1);
    f = requestTurn(f, s, -1);
    expect(f.queue).toEqual([-1]);
    expect(runFor(f, 4000).f.left).toBe(3);
  });
});
