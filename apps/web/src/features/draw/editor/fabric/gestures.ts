// The selection mode's gestures on Fabric (the Sélection tool): choosing layers, moving them (snapped by the editor's
// snapper — the model's snapBox —, Ctrl: free), turning them (Maj: by 15°, the model's snapAngle), resizing them (snapped
// too: resize.ts; a locked ratio: corners only, Maj does not free it). Nothing is written while the gesture lasts: when it ends, the
// layers' new transforms are reported (`transformed`, after Fabric's own handling of the release, with a rotation's
// cumulative turn: turning.ts), and the editor makes them an operation; the document shown again sets the objects (`dirty`: even if the operation refused them).
import { ActiveSelection, type Canvas, type FabricObject } from 'fabric';
import { snapAngle, type Guide, type Id } from '@slopesque/draw';
import type { Snapper, TransformChange } from '../engine/types';
import { readTransform } from './place';
import { snapResize } from './resize';
import type { LayerScene } from './scene';
import { Turning } from './turning';

export interface GestureHost {
  scene: LayerScene;
  snapper(): Snapper | null;
  setGuides(guides: readonly Guide[]): void;
  transformed(changes: readonly TransformChange[], turned: number | null): void;
  selected(ids: readonly Id[]): void;
  /** The engine is choosing objects itself (its `select`, a `show`): no event. */
  muted(): boolean;
}

/** The objects of a target (a multiple selection: its members). */
const members = (o: FabricObject) => (o instanceof ActiveSelection ? o.getObjects() : [o]);

export function attachGestures(canvas: Canvas, host: GestureHost) {
  const idsOf = (objs: FabricObject[]) => objs.flatMap(o => host.scene.idOf(o) ?? []);
  /** Maj frees the ratio of a corner, unless one of the chosen layers locks it. */
  const ratioKey = () => {
    const locked = idsOf(canvas.getActiveObjects()).some(id => host.scene.layerOf(id)?.t.lockRatio);
    canvas.uniScaleKey = locked ? null : 'shiftKey';
  };

  canvas.on('object:moving', ({ target, e }) => {
    const snap = host.snapper();
    if (!snap || e.ctrlKey || e.metaKey) return host.setGuides([]);
    const b = target.getBoundingRect();
    const r = snap({ x: b.left, y: b.top, w: b.width, h: b.height }, idsOf(members(target)));
    if (!r) return host.setGuides([]);
    target.set({ left: target.left + r.dx, top: target.top + r.dy });
    target.setCoords();
    host.setGuides(r.guides);
  });
  canvas.on('object:scaling', ({ target, transform, e }) => {
    const snap = host.snapper();
    host.setGuides(snap ? snapResize(target, transform, e, snap, idsOf(members(target))) : []);
  });
  const turning = new Turning();
  canvas.on('object:rotating', ({ target, e, transform }) => {
    if (e.shiftKey) target.rotate(snapAngle(target.angle));
    turning.move(target.angle, transform.original.angle ?? target.angle);
  });
  canvas.on('mouse:down', () => void turning.end()); // a gesture that turned nothing leaves no turn behind
  canvas.on('mouse:up', () => host.setGuides([]));
  canvas.on('object:modified', ({ target }) => {
    const turned = turning.end();
    const changes: TransformChange[] = [];
    for (const o of members(target)) {
      const id = host.scene.idOf(o);
      const layer = id && host.scene.layerOf(id);
      const centre = id && host.scene.centreOf(id);
      if (!id || !layer || !centre) continue;
      changes.push({ id, t: readTransform(o, layer.t, centre) });
      host.scene.dirty.add(id);
    }
    // after Fabric has finished with the release (it still holds the selection it moved)
    if (changes.length) queueMicrotask(() => host.transformed(changes, turned));
  });
  const chosen = () => {
    ratioKey();
    if (!host.muted()) host.selected(idsOf(canvas.getActiveObjects()));
  };
  canvas.on('selection:created', chosen);
  canvas.on('selection:updated', chosen);
  canvas.on('selection:cleared', chosen);
}
