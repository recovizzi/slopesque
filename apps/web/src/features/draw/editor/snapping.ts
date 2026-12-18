// Snapping hooked to the model (spec « Grille, aimantation et repères »): a box being moved
// or a point being drawn snaps to the smart guides — the other visible layers' edges and centres, the board's — and,
// when the document's grid snaps (« invisible » or « visible »), to the grid; in the project, to the host's lines that
// snap (host.ts `HostMarks`: a page's trim, margins, centre). The tolerance is in screen px, so the view's zoom comes
// with it.
import {
  layerBounds,
  setTransform,
  snapBox,
  snapPoint,
  SNAP_TOLERANCE,
  type DrawDocument,
  type Id,
  type Pt,
  type Rect,
  type SnapOptions,
} from '@slopesque/draw';
import type { Snapper, TransformChange } from './engine/types';
import type { HostMarks } from './host';
import { currentMeasure } from './fonts/measure';
import type { EditorStore } from './store/state';
import { frameDoc } from './store/levels';

/** The host's lines that snap, as boxes without width or height (their edges and centre are the line). */
const markBoxes = (m: HostMarks | null, doc: DrawDocument): Rect[] =>
  m?.snap
    ? m.lines.map(l =>
        l.axis === 'x' ? { x: l.at, y: 0, w: 0, h: doc.canvas.height } : { x: 0, y: l.at, w: doc.canvas.width, h: 0 },
      )
    : [];

/** The snapping of a document, the layers `moving` left out, the host's lines (`marks`) too; null: neither guides,
 *  grid nor lines. */
function snapOptions(
  doc: DrawDocument,
  zoom: number,
  moving: readonly Id[],
  marks: HostMarks | null = null,
): SnapOptions | null {
  const grid = doc.view.grid === 'off' ? null : doc.view.step;
  const lines = markBoxes(marks, doc);
  if (!grid && !doc.view.guides && !lines.length) return null;
  const measure = currentMeasure();
  const layers = doc.view.guides
    ? doc.layers.flatMap(l => (l.hidden || moving.includes(l.id) ? [] : (layerBounds(l, measure) ?? [])))
    : [];
  return {
    grid,
    guides: doc.view.guides || lines.length > 0,
    others: [...layers, ...lines],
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
    const o = snapOptions(frameDoc(s), s.zoom, moving, s.level.length ? null : s.host.marks);
    return o && snapBox(box, o);
  };

/** A point a tool draws, snapped (`free`: Ctrl, as it is). */
export function snapAt(store: EditorStore, p: Pt, free: boolean) {
  const s = store.getState();
  const o = free ? null : snapOptions(frameDoc(s), s.zoom, [], s.level.length ? null : s.host.marks);
  return o ? snapPoint(p, o) : { ...p, guides: [] };
}

/** The transforms a gesture ended with, as one operation (locked layers stay: the model refuses them). */
export const setTransforms = (doc: DrawDocument, changes: readonly TransformChange[]) =>
  changes.reduce((d, c) => setTransform(d, c.id, c.t), doc);
