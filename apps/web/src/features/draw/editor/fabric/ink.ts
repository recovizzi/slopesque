// An ink layer on Fabric (spec « Pinceau et calque d'encre »): each stroke its perfect-freehand outline — the model's
// smooth closed curve (`inkStrokePath`: what the bounds measure, « Mixer » keeps and the SVG writes) —, filled with
// its colour, in the layer's local plane. A stroke's path data is kept per stroke object (the model shares a stroke
// that did not change, and keeps its outline when the layer is recentred), so a new stroke computes only its own.
import { Group, Path, type FabricObject } from 'fabric';
import { IDENTITY_MATRIX, inkStrokePath, pathD, type InkLayer, type InkStroke } from '@slopesque/draw';

const known = new WeakMap<InkStroke, string>();

/** A stroke's outline as path data, local plane ('' when it has none). */
export function inkD(s: InkStroke): string {
  let d = known.get(s);
  if (d === undefined) {
    d = pathD(inkStrokePath(s), IDENTITY_MATRIX);
    known.set(s, d);
  }
  return d;
}

/** The layer's strokes, bottom first: one path each, or a group of them (an empty group: nothing to show). */
export function inkObject(l: InkLayer): FabricObject {
  const strokes = l.strokes.flatMap(s => {
    const d = inkD(s);
    return d ? [new Path(d, { fill: s.colour, stroke: null, strokeWidth: 0 })] : [];
  });
  return strokes.length === 1 ? strokes[0] : new Group(strokes);
}
