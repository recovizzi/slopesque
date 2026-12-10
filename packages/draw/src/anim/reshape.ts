// What every change of the frame list shares: the animated layers' cells follow their frames, the spans follow their
// bounds, the evolutions' steps follow their frames (motion-frames.ts), and stamps no cell uses any more go.
// Structural sharing as everywhere: only what changes is new.
import { usedStamps } from '../levels/tree.js';
import { reshapeMotion } from './motion-frames.js';
import type { Cell, DrawDocument, Frame, FrameSpan, FramesLayer, Id, Layer } from '../types.js';

/** A span over the new frame list: a deleted bound slides inward over the old order (no frame left: empty), and the
 *  bounds are kept in the new order (a reversed range: swapped). The same object when nothing changes. */
function reshapeSpan(span: FrameSpan, old: Map<Id, number>, oldIds: readonly Id[], next: Map<Id, number>): FrameSpan {
  if (!('from' in span)) return span;
  const a = old.get(span.from);
  const b = old.get(span.to);
  if (a === undefined || b === undefined) return span;
  let from = span.from;
  let to = span.to;
  if (!next.has(from) || !next.has(to)) {
    const left = oldIds.slice(Math.min(a, b), Math.max(a, b) + 1).filter(id => next.has(id));
    if (!left.length) return { empty: true };
    from = left[0];
    to = left[left.length - 1];
  }
  if (next.get(from)! > next.get(to)!) [from, to] = [to, from];
  return from === span.from && to === span.to ? span : { from, to };
}

/** A frames layer's cells for the new list: kept by frame id, a new frame's from `cellOf` (none: transparent). */
function reshapeCells(l: FramesLayer, frames: readonly Frame[], cellOf: CellOf): FramesLayer {
  const cells: Record<Id, Cell> = {};
  let same = true;
  for (const f of frames) {
    const c = l.cells[f.id] ?? cellOf(l, f.id);
    if (c) cells[f.id] = c;
    if (c !== l.cells[f.id]) same = false;
  }
  if (same && Object.keys(cells).length === Object.keys(l.cells).length) return l;
  return { ...l, cells };
}

/** A new frame's cell in an animated layer (undefined: none). */
export type CellOf = (layer: FramesLayer, frame: Id) => Cell | undefined;

/** The stamps some cell of an animated layer of the tree still uses (at any level: a level's view only sees its
 *  own, levels/lens.ts keeps the others'), the others dropped (the same document when none goes). */
export function pruneStamps(doc: DrawDocument): DrawDocument {
  const used = usedStamps(doc.layers);
  const ids = Object.keys(doc.stamps);
  if (ids.every(id => used.has(id))) return doc;
  return { ...doc, stamps: Object.fromEntries(ids.filter(id => used.has(id)).map(id => [id, doc.stamps[id]])) };
}

/** The document on a new frame list (at least one frame): cells, spans and stamps follow. */
export function reshape(doc: DrawDocument, frames: Frame[], cellOf: CellOf = () => undefined): DrawDocument {
  if (!doc.timeline || !frames.length) return doc;
  const oldIds = doc.timeline.frames.map(f => f.id);
  const old = new Map(oldIds.map((id, i) => [id, i]));
  const next = new Map(frames.map((f, i) => [f.id, i]));
  let changed = false;
  const layers = doc.layers.map((l): Layer => {
    let n = l.kind === 'frames' ? reshapeCells(l, frames, cellOf) : l;
    const span = l.span && reshapeSpan(l.span, old, oldIds, next);
    if (span !== l.span) n = { ...n, span };
    n = reshapeMotion(doc, n, oldIds, old, next);
    if (n !== l) changed = true;
    return n;
  });
  return pruneStamps({ ...doc, timeline: { frames }, layers: changed ? layers : doc.layers });
}
