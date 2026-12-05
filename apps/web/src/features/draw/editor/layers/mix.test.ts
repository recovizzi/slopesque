// « Mixer », « Combiner », « Pixelliser » made by the editor, on a renderer that only records what it is asked (the
// pixels themselves are compared in Chromium): one step each, the result chosen, its picture's blob stored with it;
// and no jump — a mixed picture lies exactly on its integer box, a pixelised layer is rendered straight and turned
// back around its centre, so every point of its content stays where it was shown.
import {
  applyMatrix,
  FULL_PROFILE,
  layerBounds,
  layerCorners,
  layerMatrix,
  localBounds,
  makeImage,
  makeShape,
  projectBytes,
  rasterBox,
  rectCorners,
  translateLayers,
  type DrawDocument,
  type Pt,
} from '@slopesque/draw';
import { describe, expect, test } from 'vitest';
import { blank, plus, storeOf, withRects } from '../test/docs';
import { fakeRenderer } from '../test/fake-engine';
import { mixLayers, pixeliseLayer } from './mix';

const close = (a: Pt, b: Pt, eps = 1e-6) => {
  expect(a.x).toBeCloseTo(b.x, -Math.log10(eps));
  expect(a.y).toBeCloseTo(b.y, -Math.log10(eps));
};

function withPicture(): DrawDocument {
  let doc = withRects(1);
  doc = { ...doc, assets: { pic: { mime: 'image/png', w: 40, h: 30, bytes: 10 } } };
  return plus(doc, makeImage(doc, { asset: 'pic', w: 40, h: 30 }, { x: 260.4, y: 120.7, rotation: 30, scaleX: 0.5 }));
}

describe('Mixer', () => {
  test('vectors: one compound vector in one step, chosen, nothing rendered', async () => {
    const { renderer, rendered } = fakeRenderer();
    const store = storeOf(withRects(3), FULL_PROFILE, renderer);
    const ids = store
      .getState()
      .history.present.doc.layers.slice(0, 2)
      .map(l => l.id);
    expect(await mixLayers(store, ids)).toBe(true);
    const s = store.getState();
    expect(s.history.present.doc.layers.map(l => l.kind)).toEqual(['vector', 'shape']);
    expect(s.selection).toEqual([s.history.present.doc.layers[0].id]);
    expect(s.history.past).toHaveLength(1);
    expect(rendered).toHaveLength(0);
  });

  test('with a picture: rendered in its integer box, placed exactly on it, its blob stored', async () => {
    const { renderer, rendered } = fakeRenderer();
    const doc = withPicture();
    const store = storeOf(doc, FULL_PROFILE, renderer);
    const ids = doc.layers.map(l => l.id);
    expect(await mixLayers(store, ids)).toBe(true);
    const box = rasterBox(doc.layers)!;
    expect(rendered[0].box).toEqual(box);
    expect(rendered[0].layers.map(l => l.id)).toEqual(ids);
    const s = store.getState();
    const [image] = s.history.present.doc.layers;
    expect(image.kind).toBe('image');
    expect(layerBounds(image)).toEqual(box); // the same box: no jump
    expect(image.t.scaleX).toBe(1);
    if (image.kind === 'image') {
      expect(s.history.present.doc.assets[image.asset]).toMatchObject({ w: box.w, h: box.h, mime: 'image/png' });
      expect(s.blobs.get(image.asset)).toBeInstanceOf(Blob);
    }
  });

  test('Combiner: one path, through paper.js', async () => {
    const store = storeOf(withRects(2));
    const ids = store.getState().history.present.doc.layers.map(l => l.id);
    expect(await mixLayers(store, ids, 'union')).toBe(true);
    const [v] = store.getState().history.present.doc.layers;
    expect(v.kind === 'vector' && v.items.length).toBe(1);
  });

  test('refused or made from a document that changed meanwhile: nothing happens', async () => {
    const store = storeOf(withRects(2));
    const [a] = store.getState().history.present.doc.layers;
    expect(await mixLayers(store, [a.id])).toBe(false);
    const { renderer } = fakeRenderer();
    const late = storeOf(withPicture(), FULL_PROFILE, renderer);
    const ids = late.getState().history.present.doc.layers.map(l => l.id);
    const pending = mixLayers(late, ids);
    late.getState().apply(translateLayers(late.getState().history.present.doc, [ids[0]], 5, 0));
    expect(await pending).toBe(false);
    expect(late.getState().history.present.doc.layers).toHaveLength(2);
  });
});

describe('Pixelliser', () => {
  test('a turned, scaled shape: rendered straight, turned back around its centre — its content does not move', async () => {
    const { renderer, rendered } = fakeRenderer();
    let doc = blank();
    const star = makeShape(
      doc,
      { shape: 'star', w: 120, h: 100, strokeWidth: 6 },
      { x: 203.3, y: 151.8, rotation: 30, scaleX: 0.6, scaleY: 0.7, flipX: true },
    );
    doc = plus(doc, star);
    const store = storeOf(doc, FULL_PROFILE, renderer);
    expect(await pixeliseLayer(store, star.id)).toBe(true);

    // rendered straight: same place and scale, no rotation, no flip, in an integer box
    const straight = rendered[0].layers[0];
    expect(straight.t).toMatchObject({ x: star.t.x, y: star.t.y, rotation: 0, flipX: false, scaleX: 0.6 });
    const box = rendered[0].box;
    expect([box.x, box.y, box.w, box.h].every(Number.isInteger)).toBe(true);

    const image = store.getState().history.present.doc.layers[0];
    expect(image).toMatchObject({ id: star.id, name: star.name, kind: 'image', opacity: 1 });
    expect(image.t).toMatchObject({ rotation: 30, flipX: true });
    // where a point of the straight render lands once the image is shown = where the shape showed it
    const shape = layerMatrix(star.t);
    const straightM = layerMatrix(straight.t);
    const imageM = layerMatrix(image.t);
    const local = localBounds(image)!;
    const toImage = (q: Pt): Pt => ({ x: q.x - box.x + local.x, y: q.y - box.y + local.y });
    for (const corner of rectCorners(localBounds(star)!)) {
      const onStraight = applyMatrix(straightM, corner); // the shape's point in the straight picture (board px)
      close(applyMatrix(imageM, toImage(onStraight)), applyMatrix(shape, corner));
    }
    // and the picture covers the shape as shown
    const shown = layerCorners(star)!;
    const covered = layerBounds(image)!;
    for (const p of shown) {
      expect(p.x).toBeGreaterThanOrEqual(covered.x - 1e-6);
      expect(p.y).toBeLessThanOrEqual(covered.y + covered.h + 1e-6);
    }
  });

  test('a locked layer is refused', async () => {
    const { renderer, rendered } = fakeRenderer();
    const doc = withRects(1);
    const store = storeOf({ ...doc, layers: [{ ...doc.layers[0], locked: true }] }, FULL_PROFILE, renderer);
    expect(await pixeliseLayer(store, doc.layers[0].id)).toBe(false);
    expect(rendered).toHaveLength(0);
  });
});

describe('the project’s weight', () => {
  /** A profile one byte short of what mixing every layer of `doc` makes the project weigh. */
  async function tight(doc: DrawDocument) {
    const roomy = storeOf(doc, FULL_PROFILE, fakeRenderer().renderer);
    await mixLayers(
      roomy,
      doc.layers.map(l => l.id),
    );
    const after = roomy.getState();
    return {
      ...FULL_PROFILE,
      limits: { ...FULL_PROFILE.limits, projectBytes: projectBytes(after.history.present.doc, after.blobs) - 1 },
    };
  }

  test('a mix that would make the project heavier than the profile allows: refused, said, unchanged', async () => {
    const doc = withPicture();
    const profile = await tight(doc);
    const store = storeOf(doc, profile, fakeRenderer().renderer);
    expect(
      await mixLayers(
        store,
        doc.layers.map(l => l.id),
      ),
    ).toBe(false);
    const s = store.getState();
    expect(s.history.present.doc).toBe(doc);
    expect(s.history.past).toHaveLength(0);
    expect(s.blobs.size).toBe(0);
    expect(s.notice).toMatchObject({ refusal: { kind: 'bytes', limit: profile.limits.projectBytes } });
  });

  test('a pixelised layer too', async () => {
    const doc = withPicture();
    const small = { ...FULL_PROFILE, limits: { ...FULL_PROFILE.limits, projectBytes: projectBytes(doc) } };
    const store = storeOf(doc, small, fakeRenderer().renderer);
    expect(await pixeliseLayer(store, doc.layers[1].id)).toBe(false);
    expect(store.getState().notice).toMatchObject({ refusal: { kind: 'bytes' } });
  });
});
