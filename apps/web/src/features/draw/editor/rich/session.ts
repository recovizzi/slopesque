// The rich text's level (openspec add-book-app, spec draw-app « Calque texte riche : le niveau Texte »): a rich layer
// is written in the host's box (host.ts `RichPlugin.Box`) as a composition is opened — the trail « ‹ Page 3 › Texte »
// and « ✓ Terminé », the rest of the drawing's chrome gone —; the box says each change of the text, kept here
// without a step; Échap, « Terminé », a click beside the box end the writing: its last change becomes ONE step of the
// drawing (`editRich`), the picture made again belongs to it (pictures.ts). While it is written, the canvas shows the
// layer hidden (the box holds its text) and chooses nothing. A box drawn with the Texte tool is written before it is
// in the drawing (`writeNewRich`): its text starts in the tool's style, and the box and its text are added together
// when the writing ends (one step), never if it stays empty — as a new plain text.
import {
  addLayer,
  editRich,
  richIsEmpty,
  toPlain,
  toRich,
  type DrawDocument,
  type Id,
  type RichLayer,
  type RichPatch,
  type RunStyle,
} from '@slopesque/draw';
import type { DrawBlobs } from '../engine/render-types';
import { frameDoc } from '../store/levels';
import type { EditorState, EditorStore } from '../store/state';

/** The rich layer `id` of the open level, when the profile and the host write rich texts. */
function richLayer(s: EditorState, id: Id) {
  if (!s.profile.rich || !s.host.rich) return null;
  const l = frameDoc(s).layers.find(x => x.id === id);
  return l?.kind === 'rich' ? l : null;
}

/** The editor writes rich texts (its profile and its host). */
export const writesRich = (s: EditorState) => s.profile.rich !== null && s.host.rich !== null;

/** Opens the « Texte » level on the rich layer `id` of the open level; false when it cannot. */
export function openRich(store: EditorStore, id: Id): boolean {
  const s = store.getState();
  if (s.writingRich || !richLayer(s, id)) return false;
  s.endGesture();
  s.select([id]);
  s.set({
    writingRich: { id, patch: null, blobs: new Map(), created: null, start: null },
    layerMenu: null,
    notice: null,
  });
  return true;
}

/** Writes a box drawn with the Texte tool, its text starting in `start`; false when the editor writes no rich text. */
export function writeNewRich(store: EditorStore, layer: RichLayer, start: RunStyle): boolean {
  const s = store.getState();
  if (s.writingRich || !writesRich(s)) return false;
  s.endGesture();
  s.select([]);
  s.set({
    writingRich: { id: layer.id, patch: null, blobs: new Map(), created: layer, start },
    layerMenu: null,
    notice: null,
  });
  return true;
}

/** The layer being written: the drawing's, or the box just drawn. */
export function writtenRich(s: EditorState): RichLayer | null {
  const w = s.writingRich;
  if (w?.created) return w.created;
  const l = w ? frameDoc(s).layers.find(x => x.id === w.id) : undefined;
  return l?.kind === 'rich' ? l : null;
}

/** The box's change of the text: kept until the writing ends (the blobs of its pictures with it). */
export function changeRich(store: EditorStore, patch: RichPatch, blobs?: DrawBlobs) {
  const w = store.getState().writingRich;
  if (!w) return;
  const merged = { ...w.patch, ...patch, assets: { ...w.patch?.assets, ...patch.assets } };
  const kept = blobs?.size ? new Map([...w.blobs, ...blobs]) : w.blobs;
  store.getState().set({ writingRich: { ...w, patch: merged, blobs: kept } });
}

/** Ends the writing: its last change one step of the drawing (nothing changed: none). */
export function closeRich(store: EditorStore) {
  const s = store.getState();
  const w = s.writingRich;
  if (!w) return;
  s.set({ writingRich: null });
  if (w.created) return void addNewRich(store, w.created, w.patch, w.blobs);
  if (!w.patch) return;
  s.endGesture();
  s.apply(editRich(frameDoc(s), w.id, w.patch), { blobs: w.blobs, select: [w.id] });
  store.getState().endGesture();
}

/** A box drawn with the Texte tool, added with its text (one step); nothing when its text stays empty. */
function addNewRich(store: EditorStore, layer: RichLayer, patch: RichPatch | null, blobs: DrawBlobs) {
  const s = store.getState();
  if (richIsEmpty(patch?.doc ?? layer.doc)) return;
  s.endGesture();
  const added = addLayer(frameDoc(s), layer, s.profile);
  if (!added.ok) return void s.apply(added, { adding: 'rich' });
  s.apply(editRich(added.doc, layer.id, patch ?? {}), { blobs, select: [layer.id], adding: 'rich' });
  store.getState().endGesture();
}

/** A plain text made rich (one step), then written. */
export function makeRich(store: EditorStore, id: Id) {
  const s = store.getState();
  if (!writesRich(s)) return;
  if (s.apply(toRich(frameDoc(s), id, { pxPerPt: s.profile.text.pxPerPt }), { select: [id] })) openRich(store, id);
}

/** A rich text made plain (one step; what a plain text cannot hold is lost: the caller asked first). */
export function makePlain(store: EditorStore, id: Id) {
  const s = store.getState();
  const rich = s.host.rich;
  if (!rich) return;
  s.apply(toPlain(frameDoc(s), id, { pxPerPt: s.profile.text.pxPerPt, ...(rich.base && { base: rich.base }) }), {
    select: [id],
  });
}

const hidden = new WeakMap<DrawDocument, { id: Id; doc: DrawDocument }>();

/** What the canvas shows: the open level on its frame, the rich layer being written hidden (its box holds it). */
export function shownDoc(s: EditorState): DrawDocument {
  const doc = frameDoc(s);
  const id = s.writingRich?.id;
  if (!id) return doc;
  const known = hidden.get(doc);
  if (known?.id === id) return known.doc;
  const shown = { ...doc, layers: doc.layers.map(l => (l.id === id ? { ...l, hidden: true } : l)) };
  hidden.set(doc, { id, doc: shown });
  return shown;
}
