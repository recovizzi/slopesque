// The evolution's actions on the store (openspec add-draw-motion, design.md § 6.1, § 11; spec « Évolution : faire
// évoluer un calque », « le bandeau et les étapes »), each one step of the history built on the level's view: « Faire
// évoluer » — the « Début » on the current frame (or the first of the strip's selection), the « Fin » on the
// selection's last (else the layer's span's); a still project animated first (1 s of 10 frames); fewer than 3 frames
// covered: the window « Ajouter des images » asked first (`evolveAsk`) —, then the editor on the « Fin », the layer
// chosen; a passage's options (the ease remembered for the next evolution), a step dragged, the evolution stopped
// keeping the current frame's state, the playhead to a step.
import {
  addMotionFrames,
  framesThatFit,
  frameIndex,
  framesOf,
  motionBounds,
  motionCoverage,
  moveStep,
  setPassage,
  startMotion,
  stopMotion,
  MOTION_MIN_FRAMES,
  type DrawDocument,
  type EditorProfile,
  type Id,
  type OpResult,
  type PassagePatch,
} from '@slopesque/draw';
import { selectedFrames } from '../anim/selection';
import { measureText } from '../fonts/measure';
import { frameIndexOf, levelDoc } from '../store/levels';
import type { EditorStore } from '../store/store';

/** Built on the level's view (its timeline, its layers as they are: never a frame's state). */
const LEVEL = { on: 'level' } as const;

/** « Faire évoluer » asked on fewer than 3 frames: the layer, the « Début », the « Fin » (null: no frame after the
 *  « Début ») and how many frames that covers. */
export interface EvolveAsk {
  layer: Id;
  from: Id;
  to: Id | null;
  covers: number;
}

/** The result applied, then the editor on the « Fin » (the frame and the strip's selection), the layer chosen. */
function started(store: EditorStore, id: Id, r: OpResult<{ end: Id | null }>): boolean {
  const s = store.getState();
  if (!s.apply(r, { ...LEVEL, select: [id] }) || !r.ok || !r.end) return false;
  store.getState().set({ frame: r.end, frameKeys: { a: r.end, b: r.end }, playing: false });
  return true;
}

/** « Faire évoluer » on a layer of the open level (see the head comment); true when the evolution was made. */
export function evolve(store: EditorStore, id: Id): boolean {
  const s = store.getState();
  const view = levelDoc(s);
  if (!view.timeline) return started(store, id, startMotion(view, id, null, null, s.lastEase, s.profile));
  const current = s.frame ?? framesOf(view)[0]?.id;
  if (!current) return false;
  const b = motionBounds(view, id, current, selectedFrames(view, s));
  const covers = b ? motionCoverage(view, b.from, b.to) : 1;
  if (!b || covers < MOTION_MIN_FRAMES) {
    store.setState({ evolveAsk: { layer: id, from: b?.from ?? current, to: b?.to ?? null, covers } });
    return false;
  }
  return started(store, id, startMotion(view, id, b.from, b.to, s.lastEase, s.profile));
}

/** « Ajouter des images »'s frames: an evolution covering `covers` frames of `ms`, the « Début » counted (1 s at 10
 *  per second, 10 frames: the « Début » and 9 more), as many as the timeline still takes. */
export function framesToAdd(view: DrawDocument, covers: number, ms: number, profile: EditorProfile) {
  const wanted = Math.max(1, Math.round(covers) - 1);
  return { wanted, fit: Math.min(wanted, framesThatFit(view, ms, profile)) };
}

/** « Ajouter » of the window: the frames inserted after the « Début », the evolution from it to the last of them
 *  (one step); « Garder ces images »: the evolution as it was asked (when there is a frame after the « Début »). */
export function answerEvolve(store: EditorStore, add: { count: number; ms: number } | null): boolean {
  const s = store.getState();
  const ask = s.evolveAsk;
  store.setState({ evolveAsk: null });
  if (!ask) return false;
  const view = levelDoc(s);
  const start = (doc: DrawDocument, to: Id) => startMotion(doc, ask.layer, ask.from, to, s.lastEase, s.profile);
  if (!add) return !!ask.to && started(store, ask.layer, start(view, ask.to));
  const r = addMotionFrames(view, ask.from, add.count, add.ms, s.profile);
  if (!r.ok) return s.apply(r, LEVEL);
  const last = r.ids[r.ids.length - 1];
  return !!last && started(store, ask.layer, start(r.doc, last));
}

/** A passage's options (the banner's « ▾ », a ◆'s menu); a chosen ease becomes the next evolution's. */
export function setPassageOf(store: EditorStore, id: Id, k: number, patch: PassagePatch) {
  const s = store.getState();
  s.apply(setPassage(levelDoc(s), id, k, patch), LEVEL);
  if (patch.ease) store.getState().set({ lastEase: patch.ease });
}

/** The ✕ of the banner: the evolution gone, the layer keeping its state on the current frame. */
export function stopEvolution(store: EditorStore, id: Id) {
  const s = store.getState();
  const index = frameIndexOf(s);
  if (index !== null) s.apply(stopMotion(levelDoc(s), id, index, { measure: measureText }), LEVEL);
}

/** The playhead to step k of the layer's evolution (the frame and the strip's selection). */
export function goToStep(store: EditorStore, id: Id, k: number) {
  const s = store.getState();
  const view = levelDoc(s);
  const frame = view.layers.find(l => l.id === id)?.motion?.keys[k]?.frame;
  if (frame && frameIndex(view, frame) >= 0) s.set({ frame, frameKeys: { a: frame, b: frame }, playing: false });
}

/** Step k dragged to frame index `to` (a ◆ on the span bar: one step for the whole drag, `gesture`). */
export function dragStep(store: EditorStore, id: Id, k: number, to: number, gesture: boolean) {
  const s = store.getState();
  const view = levelDoc(s);
  const frame = framesOf(view)[to]?.id;
  if (frame) s.apply(moveStep(view, id, k, frame), { ...LEVEL, gesture: gesture ? `step:${id}:${k}` : undefined });
}
