// A layer and the frames: the « ⋯ » entries per profile and document, « Visible sur les images … » and « Mixer dans
// l'animation » on the strip's selection — an evolving layer on every frame of its evolution, whatever the scope.
import {
  FULL_PROFILE,
  makeShape,
  makeText,
  setLocked,
  setSpan,
  spanIndices,
  startMotion,
  type DrawDocument,
  type Id,
} from '@slopesque/draw';
import { describe, expect, test } from 'vitest';
import { animated, frameIds, framesLayer } from '../test/anim';
import { plus, withRects } from '../test/docs';
import { followScope, frameMenu, mixInto, spanOff, spanOn } from './layer-frames';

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
      mix: 'Mixer dans l’animation (images 8 → 20)',
      mixTip: 'Dessine le calque dans le calque animé, sur ces images, puis le retire de la liste',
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

/** A rectangle of `animated(n)` visible on frames `from` → `to` (indices; null: every frame), evolving over them. */
function evolvingOn(n: number, from: number, to: number, spanned: boolean) {
  let doc = animated(n);
  const shape = makeShape(doc, { shape: 'rect', w: 100, h: 50, strokeWidth: 2 }, { x: 100, y: 100 });
  doc = plus(doc, shape);
  const f = frameIds(doc);
  if (spanned) doc = setSpan(doc, shape.id, f.slice(from, to + 1));
  const r = startMotion(doc, shape.id, f[from], f[to], 'linear', FULL_PROFILE);
  if (!r.ok) throw new Error('refused');
  return { doc: r.doc, id: shape.id, f };
}

const stampedOn = (doc: DrawDocument, f: readonly Id[]) => {
  const frames = doc.layers.find(l => l.kind === 'frames');
  if (frames?.kind !== 'frames') throw new Error('frames');
  return f.map(x => frames.cells[x]?.stamps.length ?? 0);
};

describe('an evolving layer', () => {
  test('mixed into every frame of its evolution (its span), whatever the scope; the label says which', () => {
    const { doc, id, f } = evolvingOn(10, 2, 7, true);
    expect(frameMenu(doc, [id], FULL_PROFILE, at([f[4]]))?.mix).toBe('Mixer dans l’animation (images 3 → 8)');
    expect(frameMenu(doc, [id], FULL_PROFILE, at(f, true))?.mix).toBe('Mixer dans l’animation (images 3 → 8)');
    expect(frameMenu(doc, [id], FULL_PROFILE, at([f[4]]))?.mixTip).toContain('son état sur chaque image');
    const mixed = mixInto(doc, [id], [f[4]]);
    expect(mixed.layers.some(l => l.id === id)).toBe(false);
    expect(stampedOn(mixed, f)).toEqual([0, 0, 1, 1, 1, 1, 1, 1, 0, 0]);
  });

  test('visible on every frame: all of them, even from one frame', () => {
    const { doc, id, f } = evolvingOn(6, 0, 5, false);
    expect(frameMenu(doc, [id], FULL_PROFILE, at([f[2]]))?.mix).toBe('Mixer dans l’animation (toutes les images)');
    expect(stampedOn(mixInto(doc, [id], [f[2]]), f)).toEqual([1, 1, 1, 1, 1, 1]);
  });

  test('with a plain layer: each on its own frames, the label says so', () => {
    const e = evolvingOn(10, 2, 7, true);
    const { doc, id } = withText(e.doc);
    expect(frameMenu(doc, [e.id, id], FULL_PROFILE, at([e.f[0]]))?.mix).toBe(
      'Mixer dans l’animation (image 1 ; évolutions entières)',
    );
    expect(stampedOn(mixInto(doc, [e.id, id], [e.f[0]]), e.f)).toEqual([1, 0, 1, 1, 1, 1, 1, 1, 0, 0]);
    // « Aussi sur » only when every layer followed the scope
    expect([followScope(doc, [id]), followScope(doc, [e.id, id])]).toEqual([true, false]);
  });
});
