// The compositions' operations (add-draw-motion design.md § 7; spec « Composition : animer un calque », « le temps »,
// « dupliquer et supprimer »). Each works on a LEVEL seen as a document (levels/lens.ts) and is run through
// `withinLevel`, which also refuses past the project's 40 layers (`allLayers`). Duplicating a composition rekeys its
// subtree (ops/layers.ts, `duplicateLayers`); deleting one deletes its subtree (`removeLayers`, its stamps pruned).
import { clipMotion } from '../anim/clip-motion.js';
import { sameSpan, spanIndices } from '../anim/timeline.js';
import { newId } from '../ids.js';
import { makeComp } from '../layers.js';
import { compAt, levelView, writeLevel, type LevelPath } from '../levels/lens.js';
import { remapFrames } from '../levels/rekey.js';
import { compDepth } from '../levels/tree.js';
import type { EditorProfile } from '../profile.js';
import type { DrawDocument, Frame, FrameSpan, Id, Layer, Playback } from '../types.js';
import { replaceLayers, updateLayer } from '../layer-update.js';
import { NO_ANIMATION, sideRefusal, type OpResult, type Refusal } from '../op-result.js';

/** Why the layers `ids` of the level at `level` (its path) cannot become a composition (null: they can): no
 *  composition in the profile, no animation, a locked layer, different spans, past the profile's depth (the level,
 *  plus the compositions the layers hold, plus the new one), a canvas larger than an animation's side (the editor
 *  offers « Réduire à 800 px » first). The project's 40 layers are the tree's: `withinLevel` says them. */
export function composeRefusal(
  view: DrawDocument,
  ids: readonly Id[],
  level: LevelPath,
  profile: EditorProfile,
): Refusal | null {
  const chosen = view.layers.filter(l => ids.includes(l.id));
  const anim = profile.animation;
  if (!profile.comp) return { kind: 'comp' };
  if (!anim) return NO_ANIMATION;
  if (chosen.some(l => l.locked)) return { kind: 'locked' };
  if (!chosen.every(l => sameSpan(l.span, chosen[0].span))) return { kind: 'spans' };
  if (level.length + 1 + Math.max(0, ...chosen.map(compDepth)) > profile.comp.depth)
    return { kind: 'depth', limit: profile.comp.depth };
  const { width, height } = view.canvas;
  if (Math.max(width, height) > anim.side) return sideRefusal(anim.side, width, height);
  return null;
}

/** « Animer ce calque » (one layer), « Animer ensemble » (several, the same span): the chosen layers, WHOLE (their
 *  transform, opacity, mask, effects, evolution), into a new composition where the topmost of them was — neutral (its
 *  matrix the identity: nothing moves), with their span, « En boucle », the layer's name (several: « Composition
 *  1 »…). Its timeline: a copy of its span's frames (every frame without a span; same delays, new ids); in a still
 *  level, one frame of the initial delay. Its layers follow the new ids (cells, steps; a step outside the span
 *  replaced by one at its bound), their span dropped (the composition's replaces it). `id`: the composition (null:
 *  no layer chosen). Refusals: `composeRefusal`. */
export function compose(
  view: DrawDocument,
  ids: readonly Id[],
  level: LevelPath,
  profile: EditorProfile,
): OpResult<{ id: Id | null }> {
  const chosen = view.layers.filter(l => ids.includes(l.id));
  if (!chosen.length) return { ok: true, doc: view, id: null };
  const refusal = composeRefusal(view, ids, level, profile);
  if (refusal) return { ok: false, refusal };
  let frames: Frame[];
  let inner: Layer[];
  if (view.timeline) {
    const all = view.timeline.frames;
    const s = spanIndices(view, chosen[0]);
    const { from, to } = typeof s === 'object' ? s : { from: 0, to: all.length - 1 };
    const map = new Map(all.slice(from, to + 1).map(f => [f.id, newId()]));
    frames = all.slice(from, to + 1).map(f => ({ ...f, id: map.get(f.id)! }));
    inner = chosen.map(l => ({ ...remapFrames(clipMotion(view, l, from, to), map), span: null }));
  } else {
    frames = [{ id: newId(), ms: profile.animation!.delay.initial }];
    inner = chosen;
  }
  const name = chosen.length === 1 ? chosen[0].name : undefined;
  inner = inner.map(l => (l.pin ? { ...l, pin: null } : l)); // a pinned layer is its own level's background
  const made = makeComp(view, { layers: inner, timeline: { frames }, playback: 'loop' }, name);
  const comp = { ...made, span: chosen[0].span };
  return { ok: true, doc: replaceLayers(view, ids, comp), id: comp.id };
}

/** « En boucle » / « Une fois (puis la dernière image) »: how a composition plays in its parent (a locked one, or
 *  another layer: no change). */
export const setPlayback = (view: DrawDocument, id: Id, playback: Playback) =>
  updateLayer(view, id, l => (l.kind !== 'comp' || l.locked || l.playback === playback ? l : { ...l, playback }));

/** On leaving the composition at `path` for its parent (« ✓ Appliquer », Échap, a link of the breadcrumb): a parent
 *  still or of one frame takes the composition's delays when it has several — the parent's timeline a copy of them
 *  (its one frame kept as the first, new ids after it; a still project becomes animated), the parent's cells of
 *  that frame linked to every frame, its spans on that frame stretched to the whole timeline. One step, done at the
 *  parent's level; else the same document. */
export function fitParentTimeline(doc: DrawDocument, path: LevelPath): DrawDocument {
  const comp = compAt(doc, path);
  const parentPath = path.slice(0, -1);
  const parent = levelView(doc, parentPath);
  if (!comp || !parent || comp.timeline.frames.length < 2) return doc;
  if (parent.timeline && parent.timeline.frames.length > 1) return doc;
  const only = parent.timeline?.frames[0].id ?? null;
  const frames = comp.timeline.frames.map((f, i) => ({ id: i === 0 && only ? only : newId(), ms: f.ms }));
  const whole: FrameSpan = { from: frames[0].id, to: frames[frames.length - 1].id };
  const layers = parent.layers.map((l): Layer => {
    let n = l;
    if (only && l.span && 'from' in l.span && l.span.from === only && l.span.to === only) n = { ...n, span: whole };
    if (only && n.kind === 'frames' && n.cells[only]) {
      const cell = n.cells[only];
      n = { ...n, cells: Object.fromEntries(frames.map(f => [f.id, cell])) };
    }
    return n;
  });
  return writeLevel(doc, parentPath, { ...parent, layers, timeline: { frames } });
}
