// « Faire évoluer » on a group (spec « Évolution : faire évoluer un calque », scenario « Un groupe de calques »): the
// chosen layers evolve together from the current frame — one window, one step, the frames added once —; on the « Fin »,
// moving or recolouring the group changes every layer's « Fin », and their « Début » stays.
import { framesOf, recolour, translateLayers, type DrawDocument } from '@slopesque/draw';
import { describe, expect, test } from 'vitest';
import { layerOf, storeOf } from '../test/docs';
import { smallRects } from '../test/levels';
import { frameDoc, frameIndexOf, levelDoc } from '../store/levels';
import { answerEvolveLength, evolve } from './start';

const frameIds = (doc: DrawDocument) => framesOf(doc).map(f => f.id);

/** A still project of three rectangles, the first two evolving together over 10 frames; the editor on the « Fin ». */
function group() {
  const still = smallRects(3);
  const store = storeOf(still);
  const ids = still.layers.slice(0, 2).map(l => l.id);
  store.getState().select(ids);
  evolve(store, ids);
  answerEvolveLength(store, { count: 10, length: { value: 1, unit: 's' } });
  return { store, ids, other: still.layers[2].id };
}

describe('« Faire évoluer » on a group', () => {
  test('the same Début and Fin for each, the frames made once, one step, the group chosen on the Fin', () => {
    const { store, ids, other } = group();
    const s = store.getState();
    const all = frameIds(levelDoc(s));
    expect(all).toHaveLength(10);
    for (const id of ids) expect(layerOf(levelDoc(s), id).motion!.keys.map(k => k.frame)).toEqual([all[0], all[9]]);
    expect(layerOf(levelDoc(s), other).motion).toBeNull();
    expect(s.history.past).toHaveLength(1);
    expect(s.selection).toEqual(ids);
    expect(frameIndexOf(s)).toBe(9);
  });

  test('on the Fin, the group moved and recoloured: every layer’s Fin follows, its Début stays', () => {
    const { store, ids } = group();
    const before = ids.map(id => layerOf(levelDoc(store.getState()), id).motion!.keys.map(k => k.pose));
    store.getState().apply(translateLayers(frameDoc(store.getState()), ids, 90, 0));
    store.getState().apply(recolour(frameDoc(store.getState()), ids, 'primary', '#0000ffff'));
    ids.forEach((id, i) => {
      const [start, end] = layerOf(levelDoc(store.getState()), id).motion!.keys.map(k => k.pose);
      expect(start).toEqual(before[i][0]);
      expect(end.t.x).toBeCloseTo(before[i][1].t.x + 90);
      expect(end.kind === 'shape' && end.fill).toBe('#0000ffff');
    });
  });
});
