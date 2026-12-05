// The strip's actions on the store: each one the model's operation on the strip's selection, one step; the new frames
// chosen; a refusal said by the limit note; the keys of the strip.
import {
  boomerangFrames,
  deleteFrames,
  everyOtherFrame,
  FULL_PROFILE,
  keepFrames,
  reverseFrames,
} from '@slopesque/draw';
import { describe, expect, test } from 'vitest';
import { animated, animStore, frameIds } from '../test/anim';
import { blank, storeOf } from '../test/docs';
import { scoped } from './reapply';
import {
  frameEntries,
  runFrameAction,
  runFrameCommand,
  setScopeDelay,
  setScopeSpeed,
  type FrameAction,
} from './actions';

/** A store on n frames, frames i → j chosen (the current one: i). */
function chosen(n: number, i: number, j: number) {
  const store = animStore(n);
  const f = frameIds(store.getState().history.present.doc);
  store.getState().set({ frame: f[i], frameKeys: { a: f[i], b: f[j] } });
  return { store, f, doc: () => store.getState().history.present.doc };
}

describe('the « ⋯ » entries', () => {
  test('labelled with the selection; what cannot be done disabled', () => {
    const doc = animated(24);
    const f = frameIds(doc);
    const labels = frameEntries(doc, f.slice(7, 20)).map(e => e.label);
    expect(labels).toContain('Supprimer les images 8 → 20');
    expect(labels).toContain('Dupliquer les images 8 → 20');
    expect(labels).toContain('Garder seulement les images 8 → 20');
    const one = frameEntries(doc, [f[3]]);
    expect(one.find(e => e.action === 'delete')?.label).toBe('Supprimer l’image 4');
    expect(one.find(e => e.action === 'reverse')?.reason).toBe('2 images au moins');
    const all = frameEntries(doc, f);
    expect(all.find(e => e.action === 'delete')?.reason).toBe('Une image reste toujours');
    expect(all.find(e => e.action === 'keep')?.reason).toBe('Toutes sont choisies');
    expect(frameEntries(doc, f.slice(0, 2)).every(e => e.reason === null)).toBe(true);
  });
});

describe('each action on the selection', () => {
  test('the model’s operation, on the selected frames, one step', () => {
    type Doc = ReturnType<typeof animated>;
    const sel = (d: Doc) => frameIds(d).slice(2, 6);
    const cases: [FrameAction, (d: Doc) => Doc][] = [
      ['reverse', d => reverseFrames(d, sel(d))],
      ['keep', d => keepFrames(d, sel(d))],
      ['delete', d => deleteFrames(d, sel(d))],
      ['everyOther', d => everyOtherFrame(d, sel(d), FULL_PROFILE)],
    ];
    for (const [action, op] of cases) {
      const { store, doc } = chosen(8, 2, 5);
      const before = doc();
      runFrameAction(store, action);
      expect(frameIds(doc()), action).toEqual(frameIds(op(before)));
      store.getState().undo();
      expect(doc(), action).toBe(before);
    }
  });

  test('boomerang: the selection back after itself, the selection kept', () => {
    const { store, f, doc } = chosen(7, 2, 4);
    const expected = boomerangFrames(doc(), f.slice(2, 5), FULL_PROFILE);
    runFrameAction(store, 'boomerang');
    expect(expected.ok && frameIds(expected.doc).length).toBe(9); // 1…7 with 4 3 after 5
    expect(frameIds(doc())).toHaveLength(9);
    expect(scoped(store)).toEqual(f.slice(2, 5));
  });

  test('add: a blank frame after the current one, chosen', () => {
    const { store, f, doc } = chosen(3, 1, 1);
    runFrameAction(store, 'add');
    const now = frameIds(doc());
    expect(now).toHaveLength(4);
    expect(now[2]).not.toBe(f[2]);
    expect(store.getState().frame).toBe(now[2]);
    expect(scoped(store)).toEqual([now[2]]);
  });

  test('duplicate: the copies after the selection, linked to its cells, chosen', () => {
    const { store, doc } = chosen(3, 0, 1);
    runFrameAction(store, 'duplicate');
    const now = frameIds(doc());
    expect(now).toHaveLength(5);
    expect(scoped(store)).toEqual(now.slice(2, 4));
    expect(store.getState().frame).toBe(now[2]);
    const layer = doc().layers[0];
    if (layer.kind !== 'frames') throw new Error('frames');
    expect(layer.cells[now[2]]).toBe(layer.cells[now[0]]);
  });

  test('the scope decides the frames: Image, Sélection, Toutes', () => {
    const { store, f, doc } = chosen(6, 1, 3);
    store.getState().set({ scope: 'frame' });
    runFrameAction(store, 'delete');
    expect(doc().timeline!.frames).toHaveLength(5);
    expect(doc().timeline!.frames.map(x => x.id)).not.toContain(f[1]);
    store.getState().set({ scope: 'all' });
    expect(scoped(store)).toHaveLength(5);
    expect(setScopeDelay(store, 200)).toBe(true);
    expect(doc().timeline!.frames.map(x => x.ms)).toEqual([200, 200, 200, 200, 200]);
  });

  test('a delay and a speed for the selection (the model rounds to its step)', () => {
    const { store, doc } = chosen(4, 1, 2);
    const ms = () => doc().timeline!.frames.map(x => x.ms);
    expect(setScopeDelay(store, 250)).toBe(true);
    expect(ms()).toEqual([100, 250, 250, 100]);
    setScopeSpeed(store, 2);
    expect(ms()).toEqual([100, 130, 130, 100]);
    setScopeSpeed(store, 0.5);
    expect(ms()).toEqual([100, 260, 260, 100]);
  });

  test('a refusal is said by the limit note, nothing changes', () => {
    const { store, doc } = chosen(150, 0, 0);
    const before = doc();
    runFrameAction(store, 'add');
    expect(doc()).toBe(before);
    expect(store.getState().notice?.refusal).toEqual({ kind: 'frames', limit: 150, count: 151 });
  });
});

describe('the strip’s keys', () => {
  test('« , » and « . » loop, Début and Fin go to the ends, each choosing its frame', () => {
    const { store, f } = chosen(4, 0, 0);
    runFrameCommand(store, 'prev');
    expect(store.getState().frame).toBe(f[3]);
    runFrameCommand(store, 'next');
    expect(store.getState().frame).toBe(f[0]);
    runFrameCommand(store, 'last');
    expect(scoped(store)).toEqual([f[3]]);
    runFrameCommand(store, 'first');
    expect(store.getState().frame).toBe(f[0]);
  });

  test('Entrée plays and pauses; one frame does not play; a still document: the key goes on', () => {
    const { store } = chosen(3, 0, 0);
    expect(runFrameCommand(store, 'play')).toBe(true);
    expect(store.getState().playing).toBe(true);
    runFrameCommand(store, 'play');
    expect(store.getState().playing).toBe(false);
    const one = animStore(1);
    runFrameCommand(one, 'play');
    expect(one.getState().playing).toBe(false);
    expect(runFrameCommand(storeOf(blank()), 'play')).toBe(false);
  });
});
