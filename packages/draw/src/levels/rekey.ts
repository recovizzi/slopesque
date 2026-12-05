// New frame and layer ids for a level (add-draw-motion design.md § 1, invariant 1; § 7): frame ids are unique in the
// whole document and layer ids in the whole tree, so a composition made from a level's frames, or duplicated, gets
// new ids — its timeline's, its layers' (at any depth) — and its layers' references to their level's frames (their
// span, their evolution's steps, an animated layer's cells) follow. Stamps stay shared: a copied cell names the same
// stamps (kept once in the document).
import { newId } from '../ids.js';
import type { Cell, CompLayer, Id, Layer } from '../types.js';

/** A layer's references to the frames of its level — its span, its steps, its cells — through `map` (old id → new
 *  id). A cell of a frame `map` does not name goes; a span bound or a step `map` does not name stays as it is (a
 *  composition clips them first, ops/comp.ts). The same layer when nothing changes. */
export function remapFrames(l: Layer, map: ReadonlyMap<Id, Id>): Layer {
  const to = (id: Id) => map.get(id) ?? id;
  let n = l;
  if (l.span && 'from' in l.span) {
    const span = { from: to(l.span.from), to: to(l.span.to) };
    if (span.from !== l.span.from || span.to !== l.span.to) n = { ...n, span };
  }
  if (l.motion && l.motion.keys.some(k => map.has(k.frame)))
    n = { ...n, motion: { keys: l.motion.keys.map(k => ({ ...k, frame: to(k.frame) })) } };
  if (n.kind === 'frames') {
    const cells: Record<Id, Cell> = {};
    let same = true;
    for (const [f, c] of Object.entries(n.cells)) {
      const id = map.get(f);
      if (id) cells[id] = c;
      if (id !== f) same = false;
    }
    if (!same) n = { ...n, cells };
  }
  return n;
}

/** A copy of a composition with new ids: its own, its timeline's frames, and every layer of its subtree (their frame
 *  references following); its span and steps, on its parent's frames, kept. « Dupliquer » a composition: modifying
 *  one changes nothing in the other. */
export function rekeyLevel(comp: CompLayer): CompLayer {
  const map = new Map(comp.timeline.frames.map(f => [f.id, newId()]));
  const frames = comp.timeline.frames.map(f => ({ ...f, id: map.get(f.id)! }));
  const layers = comp.layers.map(l => rekeyLayer(remapFrames(l, map)));
  return { ...comp, id: newId(), layers, timeline: { frames } };
}

/** A copy of a layer with a new id (a composition: its whole subtree rekeyed, `rekeyLevel`). */
export const rekeyLayer = (l: Layer): Layer => (l.kind === 'comp' ? rekeyLevel(l) : { ...l, id: newId() });
