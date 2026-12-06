// @vitest-environment happy-dom
// The chosen layer keeps the grab (openspec add-draw-motion, decision 24): a small rectangle chosen under a big one —
// a press within the small one's bounds takes it (the canvas's target finding, canvas.ts `grabFirst`; the Points
// tool, probe.ts `grabLayer`), even where the big one lies above; outside them, the top-most layer there, as before;
// nothing chosen, or the chosen one on top: Fabric's own choice. (Inside a composition: the e2e, draw/round5.mjs.)
import { Point, Rect } from 'fabric';
import { makeShape, type DrawDocument } from '@slopesque/draw';
import { describe, expect, test } from 'vitest';
import { blank, plus } from '../test/docs';
import { ImageCache } from './images';
import { grabFirst } from './canvas';
import { grabLayer, hitLayer } from './probe';
import { LayerScene, type SceneHost } from './scene';

/** A small rectangle (40 × 40 at 100, 100) under a big one (300 × 300 at 150, 150). */
function smallUnderBig() {
  let d = blank();
  d = plus(d, makeShape(d, { shape: 'rect', w: 40, h: 40, strokeWidth: 0 }, { x: 100, y: 100 }));
  d = plus(d, makeShape(d, { shape: 'rect', w: 300, h: 300, strokeWidth: 0 }, { x: 150, y: 150 }));
  const [small, big] = d.layers.map(l => l.id);
  return { doc: d, small, big };
}

function sceneOf(doc: DrawDocument) {
  const objects: Rect[] = [];
  const host: SceneHost = {
    getObjects: () => objects,
    insertAt: (i, ...o) => objects.splice(i, 0, ...(o as Rect[])).length,
    remove: (...o) => o.filter(x => objects.splice(objects.indexOf(x as Rect), 1).length),
    moveObjectTo: () => true,
  };
  const scene = new LayerScene(host, { blobs: new Map(), images: new ImageCache() }, () => {});
  scene.show(doc);
  return scene;
}

describe('the canvas’s target: the chosen object first', () => {
  const small = new Rect({ left: 100, top: 100, width: 40, height: 40, originX: 'center', originY: 'center' });
  const big = new Rect({ left: 150, top: 150, width: 300, height: 300, originX: 'center', originY: 'center' });
  [small, big].forEach(o => o.setCoords());
  const within = (x: number, y: number) => (o: Rect) => o.containsPoint(new Point(x, y));

  test('a press within the chosen small one, under the big one: the small one', () => {
    const found = grabFirst({ target: big, container: big, subTargets: [] }, small, within(105, 95));
    expect(found.target).toBe(small);
    expect(found.container).toBe(small);
  });

  test('a press outside it: the top-most object, which may then be chosen', () => {
    expect(grabFirst({ target: big }, small, within(250, 250)).target).toBe(big);
  });

  test('nothing chosen, or the chosen one found already: Fabric’s choice as it is', () => {
    const found = { target: big, subTargets: [] };
    expect(grabFirst(found, undefined, within(105, 95))).toBe(found);
    expect(grabFirst(found, big, within(105, 95))).toBe(found);
    expect(grabFirst({ target: undefined }, small, within(105, 95)).target).toBe(small); // nothing else there
  });
});

describe('the Points tool: the layer a press takes', () => {
  test('within the chosen small layer: it, though the big one is above; else the top-most', () => {
    const { doc, small, big } = smallUnderBig();
    const scene = sceneOf(doc);
    expect(hitLayer(scene, doc, { x: 100, y: 100 })).toBe(big); // the stacking order
    expect(grabLayer(scene, doc, { x: 100, y: 100 }, [small])).toBe(small);
    expect(grabLayer(scene, doc, { x: 250, y: 250 }, [small])).toBe(big);
    expect(grabLayer(scene, doc, { x: 100, y: 100 }, [])).toBe(big);
    expect(grabLayer(scene, doc, { x: 500, y: 500 }, [small])).toBeNull();
  });

  test('a hidden chosen layer takes nothing', () => {
    const { doc, small, big } = smallUnderBig();
    const scene = sceneOf(doc);
    scene.objectOf(small)!.visible = false;
    expect(grabLayer(scene, doc, { x: 100, y: 100 }, [small])).toBe(big);
  });
});
