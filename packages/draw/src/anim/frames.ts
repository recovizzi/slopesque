// The frame list's actions (the strip's « ⋯ », spec draw-app « Animation : la frise »), each on the strip's selection
// (frame ids, taken in the timeline's order, unknown ones ignored): add a blank frame after the current one,
// duplicate, delete (one frame always stays), keep only the selection, reverse it, boomerang, one frame in two. A
// copied frame's cells are the same objects (linked: nothing is copied; painting on one later makes its own cell).
// Growing actions are refused beyond the profile's frames and length; a still document is left as it is.
import { newId } from '../ids.js';
import type { OpResult } from '../ops/common.js';
import type { EditorProfile } from '../profile.js';
import type { Cell, DrawDocument, Frame, Id } from '../types.js';
import { boomerangMotion } from './motion-boomerang.js';
import { reshape } from './reshape.js';
import { orderedFrames, timelineRefusal } from './timeline.js';

/** The frames as they are once the copies are inserted, refused beyond the limits. */
function insertCopies(
  doc: DrawDocument,
  at: number,
  copies: { frame: Frame; of: Id | null }[],
  profile: EditorProfile,
): OpResult<{ ids: Id[] }> {
  const anim = profile.animation;
  if (!anim) return { ok: false, refusal: { kind: 'animation' } };
  const frames = doc.timeline!.frames.slice();
  frames.splice(at, 0, ...copies.map(c => c.frame));
  const ms = frames.reduce((t, f) => t + f.ms, 0);
  const refusal = timelineRefusal(frames.length, ms, anim);
  if (refusal) return { ok: false, refusal };
  const source = new Map(copies.map(c => [c.frame.id, c.of]));
  const blank = (): Cell => ({ base: { from: 'blank' }, stamps: [] });
  const next = reshape(doc, frames, (l, id) => {
    const of = source.get(id);
    return of === null ? blank() : of === undefined ? undefined : l.cells[of];
  });
  return { ok: true, doc: next, ids: copies.map(c => c.frame.id) };
}

const unchanged = (doc: DrawDocument) => ({ ok: true, doc, ids: [] as Id[] }) as const;
const lastIndex = (doc: DrawDocument, ids: readonly Id[]) =>
  doc.timeline!.frames.findIndex(f => f.id === ids[ids.length - 1]);

/** « Ajouter une image »: a blank frame (the initial delay; blank cells) after `after` (unknown: at the end). */
export function addFrame(doc: DrawDocument, after: Id, profile: EditorProfile): OpResult<{ ids: Id[] }> {
  if (!doc.timeline) return unchanged(doc);
  const ms = profile.animation?.delay.initial ?? 0;
  const i = doc.timeline.frames.findIndex(f => f.id === after);
  const at = i < 0 ? doc.timeline.frames.length : i + 1;
  return insertCopies(doc, at, [{ frame: { id: newId(), ms }, of: null }], profile);
}

/** « Dupliquer »: copies of the selection (same delays, linked cells), inserted together after its last frame. */
export function duplicateFrames(
  doc: DrawDocument,
  ids: readonly Id[],
  profile: EditorProfile,
): OpResult<{ ids: Id[] }> {
  const sel = orderedFrames(doc, ids);
  if (!sel.length) return unchanged(doc);
  const ms = new Map(doc.timeline!.frames.map(f => [f.id, f.ms]));
  const copies = sel.map(of => ({ frame: { id: newId(), ms: ms.get(of)! }, of }));
  return insertCopies(doc, lastIndex(doc, sel) + 1, copies, profile);
}

/** « Aller-retour »: the selection played back after itself, linked copies after its last frame — without that last
 *  frame (the turn), and without the first when the selection is the whole timeline (the loop comes back to it):
 *  1 2 3 4 5 → 1 2 3 4 5 4 3 2 (whole), 3 4 5 of 1…7 → 3 4 5 4 3. The evolutions follow (motion-boomerang.ts: the
 *  copies show their originals' states; refused beyond 8 steps). */
export function boomerangFrames(
  doc: DrawDocument,
  ids: readonly Id[],
  profile: EditorProfile,
): OpResult<{ ids: Id[] }> {
  const sel = orderedFrames(doc, ids);
  const back = sel.slice(0, -1).reverse();
  if (sel.length === doc.timeline?.frames.length) back.pop();
  if (!back.length) return unchanged(doc);
  const ms = new Map(doc.timeline!.frames.map(f => [f.id, f.ms]));
  const copies = back.map(of => ({ frame: { id: newId(), ms: ms.get(of)! }, of }));
  const r = insertCopies(doc, lastIndex(doc, sel) + 1, copies, profile);
  if (!r.ok) return r;
  const m = boomerangMotion(
    doc,
    r.doc,
    sel,
    copies.map(c => ({ id: c.frame.id, of: c.of })),
  );
  return m.ok ? { ...r, doc: m.doc } : m;
}

/** Supprimer: the selection's frames go, their cells with them; a span bound deleted slides inward. Deleting every
 *  frame changes nothing (one always stays; the editor disables it). Down to one frame, the project may become
 *  still again: `stillNeeds` / `toStill`. */
export function deleteFrames(doc: DrawDocument, ids: readonly Id[]): DrawDocument {
  const gone = new Set(orderedFrames(doc, ids));
  if (!gone.size || gone.size === doc.timeline!.frames.length) return doc;
  return reshape(
    doc,
    doc.timeline!.frames.filter(f => !gone.has(f.id)),
  );
}

/** « Garder seulement la sélection »: the other frames deleted. */
export function keepFrames(doc: DrawDocument, ids: readonly Id[]): DrawDocument {
  const kept = new Set(orderedFrames(doc, ids));
  if (!kept.size) return doc;
  return deleteFrames(
    doc,
    doc.timeline!.frames.filter(f => !kept.has(f.id)).map(f => f.id),
  );
}

/** Inverser: the selected frames in the reverse order, in their places (a span inside it keeps its frames). */
export function reverseFrames(doc: DrawDocument, ids: readonly Id[]): DrawDocument {
  const sel = orderedFrames(doc, ids);
  if (sel.length < 2) return doc;
  const set = new Set(sel);
  const byId = new Map(doc.timeline!.frames.map(f => [f.id, f]));
  const back = sel.slice().reverse();
  let k = 0;
  const frames = doc.timeline!.frames.map(f => (set.has(f.id) ? byId.get(back[k++])! : f));
  return reshape(doc, frames);
}

/** « Une image sur deux »: the 2nd, 4th… frames of the selection deleted, each one's delay added to the frame kept
 *  before it (the same speed; a delay kept at the profile's maximum). */
export function everyOtherFrame(doc: DrawDocument, ids: readonly Id[], profile: EditorProfile): DrawDocument {
  const sel = orderedFrames(doc, ids);
  if (sel.length < 2) return doc;
  const max = profile.animation?.delay.max ?? Infinity;
  const byId = new Map(doc.timeline!.frames.map(f => [f.id, f]));
  const kept = new Map<Id, number>();
  sel.forEach((id, k) => {
    if (k % 2 === 0) kept.set(id, byId.get(id)!.ms);
    else kept.set(sel[k - 1], Math.min(max, kept.get(sel[k - 1])! + byId.get(id)!.ms));
  });
  const frames = doc.timeline!.frames.flatMap(f => {
    if (!sel.includes(f.id)) return [f];
    const ms = kept.get(f.id);
    return ms === undefined ? [] : [ms === f.ms ? f : { ...f, ms }];
  });
  return reshape(doc, frames);
}
