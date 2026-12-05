// @vitest-environment happy-dom
// The reconciliation of the document with Fabric's objects: a layer's object built again only when its content
// changed, only set when it was moved, hidden or locked; removed with its layer; in the document's order; the layers a
// gesture moved set again even when the document did not change. The level on a frame: an evolving layer only placed
// again from frame to frame, built again when its kind changes there; a composition drawn by the context's `comps`.
import { Rect, type FabricObject } from 'fabric';
import {
  frameView,
  setHidden,
  setLocked,
  translateLayers,
  updateLayer,
  withMotion,
  type DrawDocument,
} from '@slopesque/draw';
import { describe, expect, test } from 'vitest';
import { withRects } from '../test/docs';
import { composed, evolving, smallRects } from '../test/levels';
import type { BuildContext, CompPictures } from './build';
import { ImageCache } from './images';
import { contentChanged, LayerScene, type SceneHost } from './scene';

/** Fabric's canvas, as far as the scene goes: a list of objects. */
class FakeHost implements SceneHost {
  objects: FabricObject[] = [];
  getObjects() {
    return this.objects;
  }
  insertAt(index: number, ...objects: FabricObject[]) {
    this.objects.splice(index, 0, ...objects);
    return this.objects.length;
  }
  remove(...objects: FabricObject[]) {
    this.objects = this.objects.filter(o => !objects.includes(o));
    return objects;
  }
  moveObjectTo(object: FabricObject, index: number) {
    this.objects = this.objects.filter(o => o !== object);
    this.objects.splice(index, 0, object);
    return true;
  }
}

function sceneOf(doc: DrawDocument, ctx: Partial<BuildContext> = {}) {
  const host = new FakeHost();
  const scene = new LayerScene(host, { blobs: new Map(), images: new ImageCache(), ...ctx }, () => {});
  scene.show(doc);
  return { host, scene, ids: (h: FakeHost) => h.objects.map(o => scene.idOf(o)) };
}

describe('the scene', () => {
  test('one object per layer, in the document’s order', () => {
    const doc = withRects(3);
    const { host, ids } = sceneOf(doc);
    expect(ids(host)).toEqual(doc.layers.map(l => l.id));
  });

  test('a moved layer keeps its object, placed again', () => {
    const doc = withRects(2);
    const { host, scene } = sceneOf(doc);
    const [a, b] = doc.layers;
    const objA = scene.objectOf(a.id)!;
    const objB = scene.objectOf(b.id)!;
    const moved = translateLayers(doc, [a.id], 30, 0);
    expect(scene.show(moved)).toEqual([a.id]);
    expect(scene.objectOf(a.id)).toBe(objA);
    expect(scene.objectOf(b.id)).toBe(objB);
    expect(objA.left).toBe(a.t.x + 30);
    expect(host.objects).toHaveLength(2);
  });

  test('hidden and locked layers set their object’s state', () => {
    const doc = withRects(1);
    const { scene } = sceneOf(doc);
    const id = doc.layers[0].id;
    const obj = scene.objectOf(id)!;
    scene.show(setLocked(setHidden(doc, id, true), id, true));
    expect(scene.objectOf(id)).toBe(obj);
    expect(obj.visible).toBe(false);
    expect(obj.lockMovementX).toBe(true);
    expect(obj.hasControls).toBe(false);
  });

  test('a changed content builds the object again', () => {
    const doc = withRects(1);
    const { host, scene } = sceneOf(doc);
    const layer = doc.layers[0];
    const obj = scene.objectOf(layer.id);
    const next = { ...doc, layers: [{ ...layer, w: 300 }] };
    expect(scene.show(next)).toEqual([layer.id]);
    expect(scene.objectOf(layer.id)).not.toBe(obj);
    expect(host.objects).toEqual([scene.objectOf(layer.id)]);
  });

  test('removed layers lose their object; a new order is followed', () => {
    const doc = withRects(3);
    const { host, scene, ids } = sceneOf(doc);
    const [a, b, c] = doc.layers;
    const next = { ...doc, layers: [c, a] };
    scene.show(next);
    expect(ids(host)).toEqual([c.id, a.id]);
    expect(scene.objectOf(b.id)).toBeUndefined();
  });

  test('an unchanged document touches nothing, unless a gesture moved a layer', () => {
    const doc = withRects(2);
    const { scene } = sceneOf(doc);
    const id = doc.layers[0].id;
    expect(scene.show(doc)).toEqual([]);
    const obj = scene.objectOf(id)!;
    obj.set({ left: 999 });
    scene.dirty.add(id);
    expect(scene.show(doc)).toEqual([id]);
    expect(obj.left).toBe(doc.layers[0].t.x);
    expect(scene.dirty.size).toBe(0);
  });

  test('contentChanged ignores the placement fields', () => {
    const [l] = withRects(1).layers;
    expect(contentChanged(l, { ...l, t: { ...l.t, x: 1 }, name: 'x', hidden: true, locked: true, opacity: 0.5 })).toBe(
      false,
    );
    if (l.kind !== 'shape') throw new Error('a shape');
    expect(contentChanged(l, { ...l, name: 'y', opacity: 0.4, corner: 3 })).toBe(true);
  });

  test('an evolving layer from frame to frame: placed again, its object kept; another kind: built again', () => {
    const { doc, id } = evolving(10);
    // the « Fin » 180 px further and an ellipse: between, a vector
    const fin = updateLayer(doc, id, l => {
      const keys = l.motion!.keys.slice();
      const p = keys[1].pose;
      if (p.kind === 'shape') keys[1] = { ...keys[1], pose: { ...p, shape: 'ellipse', t: { ...p.t, x: p.t.x + 180 } } };
      return withMotion(l, { keys });
    });
    const { scene } = sceneOf(frameView(fin, 0));
    const obj = scene.objectOf(id)!;
    expect(scene.show(frameView(fin, 0))).toEqual([]);
    scene.show(frameView(fin, 9));
    expect(scene.layerOf(id)?.kind).toBe('shape');
    expect(scene.objectOf(id)).not.toBe(obj);
    const end = scene.objectOf(id)!;
    scene.show(frameView(fin, 4));
    expect(scene.layerOf(id)?.kind).toBe('vector');
    expect(scene.objectOf(id)).not.toBe(end);
  });

  test('a composition is what the context’s `comps` draws, built again when its variant changes', () => {
    const base = smallRects(2);
    const { doc, id } = composed(base, [], [base.layers[0].id]);
    let variant = 1;
    const built: unknown[] = [];
    const comps: CompPictures = {
      build: comp => {
        built.push(comp.id);
        return { obj: new Rect({ width: 10, height: 10 }), centre: { x: 0, y: 0 } };
      },
      variant: () => [variant],
      close: () => {},
    };
    const { scene } = sceneOf(doc, { comps });
    expect(built).toEqual([id]);
    const obj = scene.objectOf(id);
    scene.show(doc);
    expect(scene.objectOf(id)).toBe(obj);
    variant = 2;
    scene.show(doc);
    expect(built).toEqual([id, id]);
    expect(scene.objectOf(id)).not.toBe(obj);
  });
});
