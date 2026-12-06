// A layer and the frames: the « ⋯ » entries per profile and document, « Visible sur les images … » and « Mixer dans
// l'animation » on the strip's selection.
import { FULL_PROFILE, makeText, setLocked, spanIndices, type DrawDocument } from '@slopesque/draw';
import { describe, expect, test } from 'vitest';
import { animated, frameIds, framesLayer } from '../test/anim';
import { plus, withRects } from '../test/docs';
import { frameMenu, mixInto, spanOff, spanOn } from './layer-frames';

const withText = (doc: DrawDocument) => {
  const t = makeText(
    doc,
    { text: 'LOL', font: 'inter', size: 40, weight: 400, italic: false, align: 'left' },
    { x: 100, y: 100 },
  );
  return { doc: plus(doc, t), id: t.id };
};

const at = (frames: readonly string[], all = false) => ({ frames, all });

describe('the entries', () => {
  const { doc, id } = withText(animated(24));
  const f = frameIds(doc);

  test('a layer of an animated project: « Visible sur … » and mixing on the scope', () => {
    const m = frameMenu(doc, [id], FULL_PROFILE, at(f.slice(7, 20)));
    expect(m).toEqual({
      visible: { label: 'Visible sur les images 8 → 20', on: false },
      mix: 'Mixer dans l’animation (8 → 20)',
      mixReason: null,
    });
    const all = frameMenu(doc, [id], FULL_PROFILE, at(f, true));
    expect(all?.mix).toBe('Mixer dans l’animation (toutes les images)');
    expect(all?.visible).toEqual({ label: 'Visible sur toutes les images', on: true });
    const one = frameMenu(doc, [id], FULL_PROFILE, at([f[4]]));
    expect(one?.mix).toBe('Mixer dans l’animation (image 5)');
    expect(one?.visible.label).toBe('Visible sur l’image 5');
  });

  test('none without animation in the profile, in a still document, for the animated layer', () => {
    expect(frameMenu(doc, [id], { ...FULL_PROFILE, animation: null }, at(f))).toBeNull();
    const still = withRects(1);
    expect(frameMenu(still, [still.layers[0].id], FULL_PROFILE, at([]))).toBeNull();
    expect(frameMenu(doc, [framesLayer(doc)], FULL_PROFILE, at(f))).toBeNull();
  });

  test('a locked animated layer: mixing disabled, said why', () => {
    const locked = setLocked(doc, framesLayer(doc), true);
    expect(frameMenu(locked, [id], FULL_PROFILE, at(f.slice(0, 2)))?.mixReason).toBe('Calque animé verrouillé');
  });
});

describe('the operations', () => {
  test('visible on the selection, then on every frame again', () => {
    const { doc, id } = withText(animated(24));
    const f = frameIds(doc);
    const spanned = spanOn(doc, [id], f.slice(7, 20));
    const layer = spanned.layers.find(l => l.id === id)!;
    expect(spanIndices(spanned, layer)).toEqual({ from: 7, to: 19 });
    expect(frameMenu(spanned, [id], FULL_PROFILE, at(f.slice(7, 20)))?.visible.on).toBe(true);
    expect(frameMenu(spanned, [id], FULL_PROFILE, at(f.slice(0, 3)))?.visible.on).toBe(false);
    expect(frameMenu(spanned, [id], FULL_PROFILE, at(f, true))?.visible.on).toBe(false);
    expect(spanOff(spanned, [id]).layers.find(l => l.id === id)!.span).toBeNull();
  });

  test('mixed into the selection: stamped in those cells, out of the list', () => {
    const { doc, id } = withText(animated(4));
    const f = frameIds(doc);
    const mixed = mixInto(doc, [id], f.slice(1, 3));
    expect(mixed.layers.some(l => l.id === id)).toBe(false);
    const frames = mixed.layers.find(l => l.kind === 'frames');
    if (frames?.kind !== 'frames') throw new Error('frames');
    expect(f.map(x => frames.cells[x].stamps.length)).toEqual([0, 1, 1, 0]);
  });
});
