// The editor's commands on its store: delete, duplicate (the copies chosen), nudge (one step per run of presses), the
// grid and the help only when the profile has them, a tool chosen with its options.
import { FULL_PROFILE } from '@slopesque/draw';
import { describe, expect, test } from 'vitest';
import { runCommand } from './commands';
import { storeOf, withRects } from './test/docs';

describe('runCommand', () => {
  test('delete removes the chosen layers', () => {
    const store = storeOf(withRects(3));
    const [a, b, c] = store.getState().history.present.doc.layers;
    store.getState().select([a.id, c.id]);
    runCommand({ kind: 'delete' }, store);
    expect(store.getState().history.present.doc.layers.map(l => l.id)).toEqual([b.id]);
    expect(store.getState().selection).toEqual([]);
  });

  test('duplicate chooses the copies; past the limit, the notice', () => {
    const store = storeOf(withRects(2));
    const [a] = store.getState().history.present.doc.layers;
    store.getState().select([a.id]);
    runCommand({ kind: 'duplicate' }, store);
    const s = store.getState();
    expect(s.history.present.doc.layers).toHaveLength(3);
    expect(s.selection).toHaveLength(1);
    expect(s.selection[0]).not.toBe(a.id);
    const full = storeOf(withRects(FULL_PROFILE.limits.layers));
    full.getState().select([full.getState().history.present.doc.layers[0].id]);
    runCommand({ kind: 'duplicate' }, full);
    expect(full.getState().notice).toMatchObject({ kind: 'limit', adding: 'shape' });
  });

  test('presses of the arrows make one step until the key is let go', () => {
    const store = storeOf(withRects(1));
    const start = store.getState().history.present.doc;
    store.getState().select([start.layers[0].id]);
    runCommand({ kind: 'nudge', dx: 1, dy: 0 }, store);
    runCommand({ kind: 'nudge', dx: 0, dy: 10 }, store);
    store.getState().endGesture();
    expect(store.getState().history.present.doc.layers[0].t).toMatchObject({
      x: start.layers[0].t.x + 1,
      y: start.layers[0].t.y + 10,
    });
    runCommand({ kind: 'undo' }, store);
    expect(store.getState().history.present.doc).toBe(start);
  });

  test('the grid and the help follow the profile', () => {
    const store = storeOf(withRects(1));
    runCommand({ kind: 'grid' }, store);
    expect(store.getState().history.present.doc.view.grid).toBe('hidden');
    runCommand({ kind: 'help' }, store);
    expect(store.getState().help).toBe(true);
    const bare = storeOf(withRects(1), { ...FULL_PROFILE, grid: false, help: false });
    runCommand({ kind: 'grid' }, bare);
    runCommand({ kind: 'help' }, bare);
    expect(bare.getState().history.present.doc.view.grid).toBe('off');
    expect(bare.getState().help).toBe(false);
  });

  test('a tool’s key chooses it, with its options', () => {
    const store = storeOf(withRects(1));
    runCommand({ kind: 'tool', tool: 'shapes', options: { shape: 'arrow' } }, store);
    expect(store.getState().tool).toBe('shapes');
    expect(store.getState().options.shapes).toEqual({ shape: 'arrow' });
  });

  test('Escape lets the layers and the notice go', () => {
    const store = storeOf(withRects(1));
    store.getState().select([store.getState().history.present.doc.layers[0].id]);
    store
      .getState()
      .set({ notice: { kind: 'limit', refusal: { kind: 'layers', limit: 10, count: 10 }, adding: null } });
    runCommand({ kind: 'deselect' }, store);
    expect(store.getState().selection).toEqual([]);
    expect(store.getState().notice).toBeNull();
  });
});
