// A project becomes animated and still again, and a layer gets its span (« Visible sur la sélection »). Animated from
// a still project (the round « Animer », or « Animation » at creation): one frame of the initial delay and an empty
// animated layer « Animation » on top. Still again when an animation is down to one frame (spec draw-app: « Une
// animation réduite à une image redevient un projet fixe »): each animated layer becomes an image of its last cell —
// the editor renders the cells that are more than a picture (`stillNeeds`), then `toStill` takes those pictures.
import { newId } from '../ids.js';
import { makeFrames } from '../layers.js';
import { updateLayer, type OpResult } from '../ops/common.js';
import type { EditorProfile } from '../profile.js';
import type { Asset, BlobId, DrawDocument, Id, ImageLayer, Layer } from '../types.js';
import { stillAt } from './motion.js';
import { pruneStamps } from './reshape.js';
import { orderedFrames, spanIndices } from './timeline.js';

/** How a still document becomes animated: its frames (of the initial delay; default 1) and whether an empty animated
 *  layer is added on top (default; « Faire évoluer » adds none: add-draw-motion design.md § 6.1). */
export interface AnimateOptions {
  frames?: number;
  layer?: boolean;
}

/** A still document made animated; refused without animation in the profile, on a canvas larger than an animation's
 *  side (the editor offers to resize it first), or with no room for the animated layer. `layer`: its id (null: the
 *  document was already animated, or no layer was asked for). */
export function makeAnimated(
  doc: DrawDocument,
  profile: EditorProfile,
  o: AnimateOptions = {},
): OpResult<{ layer: Id | null }> {
  if (doc.timeline) return { ok: true, doc, layer: null };
  const anim = profile.animation;
  if (!anim) return { ok: false, refusal: { kind: 'animation' } };
  const { width, height } = doc.canvas;
  if (Math.max(width, height) > anim.side)
    return { ok: false, refusal: { kind: 'side', limit: anim.side, width, height } };
  const withLayer = o.layer ?? true;
  if (withLayer && doc.layers.length >= profile.limits.layers)
    return { ok: false, refusal: { kind: 'layers', limit: profile.limits.layers, count: doc.layers.length } };
  const frames = Array.from({ length: Math.max(1, o.frames ?? 1) }, () => ({ id: newId(), ms: anim.delay.initial }));
  if (!withLayer) return { ok: true, doc: { ...doc, timeline: { frames } }, layer: null };
  const blank = { base: { from: 'blank' as const }, stamps: [] };
  const cells = Object.fromEntries(frames.map(f => [f.id, blank]));
  const layer = makeFrames(doc, { w: width, h: height, source: null, cells }, { x: width / 2, y: height / 2 });
  return { ok: true, doc: { ...doc, timeline: { frames }, layers: [...doc.layers, layer] }, layer: layer.id };
}

/** « Visible sur la sélection »: the layer shown from the first to the last selected frame only. */
export function setSpan(doc: DrawDocument, id: Id, ids: readonly Id[]): DrawDocument {
  const sel = orderedFrames(doc, ids);
  if (!sel.length) return doc;
  const from = sel[0];
  const to = sel[sel.length - 1];
  return updateLayer(doc, id, l =>
    l.span && 'from' in l.span && l.span.from === from && l.span.to === to ? l : { ...l, span: { from, to } },
  );
}

/** The layer shown on every frame again. */
export const clearSpan = (doc: DrawDocument, id: Id) => updateLayer(doc, id, l => (l.span ? { ...l, span: null } : l));

/** The only frame of an animation down to one (null: still, or more frames). */
const lastFrame = (doc: DrawDocument): Id | null =>
  doc.timeline && doc.timeline.frames.length === 1 ? doc.timeline.frames[0].id : null;

/** Can the document become still, and which animated layers must the editor render first (their last cell, at the
 *  layer's w × h, as a PNG): those whose cell is a source picture or has stamps. null: not an animation of one frame. */
export function stillNeeds(doc: DrawDocument): Id[] | null {
  const frame = lastFrame(doc);
  if (!frame) return null;
  return doc.layers.flatMap(l => {
    const c = l.kind === 'frames' ? l.cells[frame] : undefined;
    return c && (c.base.from === 'source' || c.stamps.length) ? [l.id] : [];
  });
}

/** A rendered picture: its blob and what the document keeps of it. */
export interface RenderedAsset {
  id: BlobId;
  meta: Asset;
}

/** An animation of one frame made still: no timeline, no stamps but those the compositions' cells use; an evolving
 *  layer its state on that frame (the frame list's actions already stop an evolution down to one step); each animated
 *  layer an image of its cell (the
 *  rendered one, or its flattened picture; an empty cell: the layer goes), same id, name and place; spans gone (a
 *  layer that was not on the frame: hidden). Missing renders (`stillNeeds`): nothing changes. */
export function toStill(doc: DrawDocument, rendered: Readonly<Record<Id, RenderedAsset>> = {}): DrawDocument {
  const frame = lastFrame(doc);
  const needs = stillNeeds(doc);
  if (!frame || !needs || needs.some(id => !rendered[id])) return doc;
  const assets = { ...doc.assets };
  const layers = doc.layers.flatMap((layer): Layer[] => {
    let l = layer;
    const hidden = l.hidden || spanIndices(doc, l) === 'none';
    if (l.motion) l = { ...stillAt(doc, l, 0), motion: null };
    if (l.kind !== 'frames') return [l.span || hidden !== l.hidden ? { ...l, hidden, span: null } : l];
    const r = rendered[l.id];
    const c = l.cells[frame];
    const asset = r ? r.id : c?.base.from === 'flat' ? c.base.asset : null;
    if (!asset) return [];
    if (r) assets[r.id] = r.meta;
    const { kind: _k, w, h, source: _s, cells: _c, ...base } = l;
    const image: ImageLayer = { ...base, hidden, span: null, kind: 'image', asset, w, h, crop: null };
    return [image];
  });
  return pruneStamps({ ...doc, timeline: null, layers, assets });
}
