// The export's box of a « Libre » animation holds the evolving layer on every frame (what each frame shows is drawn in
// it): the layer far from its « Début » on the « Fin » is not cut out of the exported frames.
import {
  addFrame,
  emptyDocument,
  framesOf,
  FULL_PROFILE,
  layerAt,
  layerBounds,
  makeShape,
  removeLayers,
  startMotion,
  translateLayers,
} from '@slopesque/draw';
import { expect, test } from 'vitest';
import { frameDoc, levelDoc, rootDoc } from '../store/levels';
import { stillBox } from '../still';
import { plus, storeOf } from '../test/docs';

test('the box of a Libre animation holds the evolving rectangle on all its frames', () => {
  let d = emptyDocument({ format: 'free', background: null, animated: true }, FULL_PROFILE);
  for (let i = 1; i < 5; i++) {
    const r = addFrame(d, d.timeline!.frames[i - 1].id, FULL_PROFILE);
    if (!r.ok) throw new Error('refused');
    d = r.doc;
  }
  d = removeLayers(
    d,
    d.layers.map(l => l.id),
  );
  const shape = makeShape(d, { shape: 'rect', w: 100, h: 50, strokeWidth: 2 }, { x: 100, y: 100 });
  d = plus(d, shape);
  const frames = framesOf(d).map(f => f.id);
  const r = startMotion(d, shape.id, frames[0], frames[4], 'linear', FULL_PROFILE);
  if (!r.ok) throw new Error('refused');
  const store = storeOf(r.doc);
  store.getState().set({ frame: frames[4], frameKeys: { a: frames[4], b: frames[4] } });
  store.getState().apply(translateLayers(frameDoc(store.getState()), [shape.id], 500, 300));
  const doc = rootDoc(store.getState());
  const box = stillBox(doc);
  const view = levelDoc(store.getState());
  for (let i = 0; i < frames.length; i++) {
    const b = layerBounds(layerAt(view, view.layers[0], i))!;
    expect(b.x, `frame ${i + 1}`).toBeGreaterThanOrEqual(box.x);
    expect(b.y, `frame ${i + 1}`).toBeGreaterThanOrEqual(box.y);
    expect(b.x + b.w, `frame ${i + 1}`).toBeLessThanOrEqual(box.x + box.w);
    expect(b.y + b.h, `frame ${i + 1}`).toBeLessThanOrEqual(box.y + box.h);
  }
});
