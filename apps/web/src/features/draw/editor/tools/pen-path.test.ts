// The pen's state machine (pen-path.ts), without a canvas: clicks make corners, a drag a symmetric node, the first
// node closes, a double-click or Entrée leaves the path open, Retour arrière and Échap, what is shown meanwhile.
import { describe, expect, test } from 'vitest';
import { PEN_IDLE, penDown, penKey, penMove, penShown, penUp, type PenState } from './pen-path';

const TOL = 5;

/** A click at (x, y) at a time (ms). */
function click(s: PenState, x: number, y: number, time: number) {
  const r = penDown(s, { x, y }, { time, tolerance: TOL });
  return { state: penUp(r.state), done: r.done };
}

/** Three corners: (0,0), (100,0), (100,100), a second apart. */
function three() {
  let s = PEN_IDLE;
  s = click(s, 0, 0, 0).state;
  s = click(s, 100, 0, 1000).state;
  return click(s, 100, 100, 2000).state;
}

describe('the pen', () => {
  test('a click is a corner; the segment to the pointer is shown', () => {
    let s = click(PEN_IDLE, 10, 20, 0).state;
    expect(s.nodes).toEqual([{ p: { x: 10, y: 20 }, in: null, out: null, kind: 'corner' }]);
    s = penMove(s, { x: 60, y: 20 }, 3);
    expect(penShown(s, TOL)).toEqual({
      nodes: [s.nodes[0], { p: { x: 60, y: 20 }, in: null, out: null, kind: 'corner' }],
      closed: false,
    });
  });

  test('a drag pulls two symmetric handles; a tiny one stays a corner', () => {
    let s = penDown(PEN_IDLE, { x: 0, y: 0 }, { time: 0, tolerance: TOL }).state;
    s = penMove(s, { x: 1, y: 1 }, 3);
    expect(s.nodes[0].kind).toBe('corner');
    s = penUp(penMove(s, { x: 30, y: -10 }, 3));
    expect(s.nodes[0]).toEqual({ p: { x: 0, y: 0 }, out: { x: 30, y: -10 }, in: { x: -30, y: 10 }, kind: 'symmetric' });
    expect(s.pulling).toBe(false);
    s = penMove(s, { x: 80, y: 80 }, 3);
    expect(s.nodes[0].out).toEqual({ x: 30, y: -10 });
  });

  test('a click on the first node closes the path; the closing is shown first', () => {
    let s = three();
    s = penMove(s, { x: 2, y: 1 }, 3);
    expect(penShown(s, TOL)).toMatchObject({ closed: true, nodes: s.nodes });
    const r = click(s, 2, 1, 3000);
    expect(r.done).toEqual({ nodes: s.nodes, closed: true });
    expect(r.state).toEqual(PEN_IDLE);
  });

  test('a double-click ends the path open, its last node where it was clicked', () => {
    let s = click(PEN_IDLE, 0, 0, 0).state;
    s = click(s, 100, 0, 1000).state;
    const r = click(s, 101, 1, 1200);
    expect(r.done).toEqual({ nodes: s.nodes, closed: false });
    expect(r.done?.nodes).toHaveLength(2);
  });

  test('two slow clicks at the same place are two nodes', () => {
    let s = click(PEN_IDLE, 0, 0, 0).state;
    s = click(s, 100, 0, 1000).state;
    const r = click(s, 100, 0, 2000);
    expect(r.done).toBeNull();
    expect(r.state.nodes).toHaveLength(3);
  });

  test('Entrée ends it open; Retour arrière takes the last node back; Échap drops it', () => {
    const s = three();
    expect(penKey(s, 'Enter')).toMatchObject({ done: { closed: false, nodes: s.nodes }, took: true, state: PEN_IDLE });
    const back = penKey(s, 'Backspace');
    expect(back.state.nodes).toEqual(s.nodes.slice(0, 2));
    expect(back).toMatchObject({ took: true, done: null });
    expect(penKey(s, 'Escape')).toEqual({ state: PEN_IDLE, done: null, took: true });
    expect(penKey(s, 'x').took).toBe(false);
  });

  test('a single node is no path; without nodes the keys are not the pen’s', () => {
    const one = click(PEN_IDLE, 0, 0, 0).state;
    expect(penKey(one, 'Enter').done).toBeNull();
    expect(penKey(penKey(one, 'Backspace').state, 'Backspace').took).toBe(false);
    expect(penKey(PEN_IDLE, 'Enter').took).toBe(false);
    expect(click(one, 0, 0, 100).done).toBeNull();
  });
});
