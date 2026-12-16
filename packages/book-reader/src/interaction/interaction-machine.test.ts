import { describe, expect, it } from 'vitest';
import {
  DRAG_PX,
  newMachine,
  step,
  type Effect,
  type Hit,
  type InputEvent,
  type Machine,
  type View,
} from './interaction-machine.js';

const view = (v: Partial<View> = {}): View => ({
  closed: false,
  turnedAway: false,
  zoomed: false,
  busy: false,
  portrait: false,
  ...v,
});
const right: Hit = { zone: 'page', side: 'right', x: 20, y: 10, corner: null, half: 'right', grab: true };
const left: Hit = { zone: 'page', side: 'left', x: 20, y: 10, corner: null, half: 'left', grab: true };

/** Runs events; returns the machine and every effect. */
function run(events: InputEvent[], v: View = view(), m: Machine = newMachine(false)) {
  const effects: Effect[] = [];
  for (const e of events) {
    const out = step(m, e, v);
    m = out.machine;
    effects.push(...out.effects);
  }
  return { m, effects, kinds: effects.map(e => e.type) };
}

const down = (
  x: number,
  y: number,
  t: number,
  hit: Hit = right,
  pointer: 'mouse' | 'touch' = 'mouse',
  id = 1,
): InputEvent => ({
  type: 'down',
  id,
  pointer,
  x,
  y,
  t,
  hit,
});
const move = (x: number, y: number, t: number, id = 1, hit: Hit = right): InputEvent => ({
  type: 'move',
  id,
  x,
  y,
  t,
  hit,
  buttons: true,
});
const up = (x: number, y: number, t: number, id = 1): InputEvent => ({ type: 'up', id, x, y, t });

describe('the interaction machine', () => {
  it('blocks the input during the arrival, but a press skips it', () => {
    const r = run(
      [down(10, 10, 0), move(100, 10, 16), up(100, 10, 30), { type: 'key', key: 'next' }],
      view(),
      newMachine(true),
    );
    expect(r.kinds).toEqual(['skipArrival']);
    expect(r.m.state.kind).toBe('arrival');
    expect(run([{ type: 'arrived' }], view(), newMachine(true)).m.state.kind).toBe('idle');
  });

  it('a press that moves 4 px is a click: the page turns once the double click is not coming', () => {
    const r = run([down(10, 10, 0), move(14, 10, 10), up(14, 10, 50)]);
    expect(r.kinds).toEqual([]);
    expect(run([down(10, 10, 0), move(14, 10, 10), up(14, 10, 50), { type: 'tick', t: 320 }]).effects).toEqual([
      { type: 'turn', dir: 1 },
    ]);
  });

  it('a click on the left half of the book turns back; in portrait, the half of the view decides', () => {
    expect(run([down(10, 10, 0, left), up(10, 10, 20), { type: 'tick', t: 300 }]).effects).toEqual([
      { type: 'turn', dir: -1 },
    ]);
    const half = { ...right, half: 'left' as const };
    expect(
      run([down(10, 10, 0, half), up(10, 10, 20), { type: 'tick', t: 300 }], view({ portrait: true })).effects,
    ).toEqual([{ type: 'turn', dir: -1 }]);
  });

  it('past the threshold a press becomes a drag (6 px with a mouse, 10 px by touch)', () => {
    expect(run([down(10, 10, 0), move(10 + DRAG_PX.mouse, 10, 10)]).kinds).toEqual(['dragStart', 'dragMove']);
    expect(run([down(10, 10, 0, right, 'touch'), move(18, 10, 10)]).kinds).toEqual([]);
    expect(run([down(10, 10, 0, right, 'touch'), move(21, 10, 10)]).kinds).toEqual(['dragStart', 'dragMove']);
  });

  it('a drag let go releases with the hand’s speed, then settles', () => {
    const r = run([down(100, 10, 0), move(80, 10, 16), move(40, 10, 32), up(20, 10, 48)]);
    const end = r.effects.find(e => e.type === 'dragEnd');
    expect(end && end.type === 'dragEnd' && end.vx).toBeLessThan(-1000);
    expect(r.m.state.kind).toBe('release');
    expect(run([{ type: 'settled' }], view(), r.m).m.state.kind).toBe('idle');
  });

  it('a press on the inner half of a page takes nothing: a click there still turns it', () => {
    const inner: Hit = { ...right, grab: false };
    expect(run([down(10, 10, 0, inner), move(60, 10, 10, 1, inner), up(60, 10, 20)]).kinds).toEqual([]);
    expect(run([down(10, 10, 0, inner), up(11, 10, 50), { type: 'tick', t: 400 }]).kinds).toEqual(['turn']);
  });

  it('no drag starts while pages move', () => {
    expect(run([down(10, 10, 0), move(40, 10, 10)], view({ busy: true })).kinds).toEqual([]);
  });

  it('a double click toggles the zoom instead of turning', () => {
    const r = run([down(10, 10, 0), up(10, 10, 30), down(12, 10, 120), up(12, 10, 150), { type: 'tick', t: 600 }]);
    expect(r.kinds).toEqual(['zoomToggle']);
  });

  it('zoomed, a drag pans and a click does nothing', () => {
    const z = view({ zoomed: true });
    expect(run([down(10, 10, 0), move(40, 10, 10), move(50, 20, 20)], z).effects).toEqual([
      { type: 'pan', dx: 30, dy: 0 },
      { type: 'pan', dx: 10, dy: 10 },
    ]);
    expect(run([down(10, 10, 0), up(10, 10, 10), { type: 'tick', t: 400 }], z).kinds).toEqual([]);
  });

  it('the closed book turns by hand; its free edge opens it; let go, it returns to its face', () => {
    const c = view({ closed: true });
    const body: Hit = { zone: 'closed', edge: false };
    const r = run([down(10, 10, 0, body), move(40, 12, 10, 1, body), up(60, 12, 40)], c);
    expect(r.kinds).toEqual(['rotateBy', 'rotateEnd']);
    expect(r.m.state.kind).toBe('returnFace');
    expect(run([{ type: 'faced' }], c, r.m).m.state.kind).toBe('idle');
    const edge: Hit = { zone: 'closed', edge: true };
    expect(run([down(10, 10, 0, edge), move(-40, 10, 10, 1, edge)], c).kinds).toEqual(['dragStart', 'dragMove']);
    expect(
      run([down(10, 10, 0, edge), move(-40, 10, 10, 1, edge)], view({ closed: true, turnedAway: true })).kinds,
    ).toEqual(['rotateBy']);
    expect(run([down(10, 10, 0, edge), up(10, 10, 5), { type: 'tick', t: 300 }], c).kinds).toEqual(['open']);
  });

  it('a second finger cancels a page held and pinches: the zoom follows the fingers’ distance', () => {
    const r = run([
      down(100, 100, 0, right, 'touch', 1),
      move(70, 100, 10, 1),
      down(200, 100, 20, right, 'touch', 2),
      move(240, 100, 30, 2),
    ]);
    expect(r.kinds).toEqual(['dragStart', 'dragMove', 'dragCancel', 'zoomBy', 'pan']);
    const zoom = r.effects.find(e => e.type === 'zoomBy');
    expect(zoom && zoom.type === 'zoomBy' && zoom.factor).toBeCloseTo(170 / 130);
    expect(run([up(240, 100, 40, 2)], view(), r.m).m.state.kind).toBe('idle');
  });

  it('the wheel zooms about the pointer, the keys turn and zoom', () => {
    const w = run([{ type: 'wheel', x: 5, y: 6, deltaY: -100 }]).effects[0];
    expect(w).toMatchObject({ type: 'zoomBy', x: 5, y: 6 });
    expect(w?.type === 'zoomBy' && w.factor).toBeGreaterThan(1);
    expect(run([{ type: 'key', key: 'prev' }]).effects).toEqual([{ type: 'turn', dir: -1 }]);
    expect(run([{ type: 'key', key: 'next' }], view({ closed: true })).effects).toEqual([{ type: 'open' }]);
    expect(run([{ type: 'key', key: 'zoomIn' }]).effects[0]).toMatchObject({ type: 'zoomBy', factor: 1.25 });
  });

  it('a corner under the mouse lifts, leaving it lets it down', () => {
    const corner: Hit = { ...right, corner: 'top' };
    const hover: InputEvent = { type: 'move', id: 1, x: 5, y: 5, t: 0, hit: corner, buttons: false };
    const r = run([hover, hover, { type: 'leave' }]);
    expect(r.effects).toEqual([{ type: 'peel', side: 'right', corner: 'top' }, { type: 'unpeel' }]);
    expect(run([hover], view({ busy: true })).effects).toEqual([]);
  });

  it('a cancelled pointer ends a drag (the page comes back)', () => {
    const r = run([down(10, 10, 0), move(40, 10, 10), { type: 'cancel', id: 1 }]);
    expect(r.kinds).toEqual(['dragStart', 'dragMove', 'dragCancel']);
    expect(r.m.state.kind).toBe('release');
  });
});
