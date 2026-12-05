// Snapping hooked to the model (spec « Grille, aimantation et repères »; the grid's controls are M2): a box being moved
// or a point being drawn snaps to the smart guides — the other visible layers' edges and centres, the board's — and,
// when the document's grid snaps (« invisible » or « visible »), to the grid. The tolerance is in screen px, so the
// view's zoom comes with it.
import {
  layerBounds,
  setTransform,
  snapBox,
  snapPoint,
  SNAP_TOLERANCE,
  type DrawDocument,
  type Id,
  type Pt,
  type SnapOptions,
} from '@slopesque/draw';
import type { Snapper, TransformChange } from './engine/types';
import { measureText } from './fonts/measure';
import type { EditorStore } from './store/store';
import { frameDoc } from './store/levels';

/** The snapping of a document, the layers `moving` left out; null: neither guides nor grid. */
export function snapOptions(doc: DrawDocument, zoom: number, moving: readonly Id[]): SnapOptions | null {
  const grid = doc.view.grid === 'off' ? null : doc.view.step;
  if (!grid && !doc.view.guides) return null;
  const others = doc.layers.flatMap(l =>
    l.hidden || moving.includes(l.id) ? [] : (layerBounds(l, measureText) ?? []),
  );
  return {
    grid,
    guides: doc.view.guides,
    others,
    canvas: { width: doc.canvas.width, height: doc.canvas.height },
    tolerance: SNAP_TOLERANCE,
    zoom,
  };
}

/** The engine's snapper for moved layers, reading the store at each move. */
export const snapperOf =
  (store: EditorStore): Snapper =>
  (box, moving) => {
    const s = store.getState();
    const o = snapOptions(frameDoc(s), s.zoom, moving);
    return o && snapBox(box, o);
  };

/** A point a tool draws, snapped (`free`: Ctrl, as it is). */
export function snapAt(store: EditorStore, p: Pt, free: boolean) {
  const s = store.getState();
  const o = free ? null : snapOptions(frameDoc(s), s.zoom, []);
  return o ? snapPoint(p, o) : { ...p, guides: [] };
}

/** The transforms a gesture ended with, as one operation (locked layers stay: the model refuses them).
 *  To move into the package: `setTransforms(doc, changes)`. */
export const setTransforms = (doc: DrawDocument, changes: readonly TransformChange[]) =>
  changes.reduce((d, c) => setTransform(d, c.id, c.t), doc);
