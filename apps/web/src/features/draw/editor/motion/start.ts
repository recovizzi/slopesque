// The evolution's actions on the store (openspec add-draw-motion, design.md § 6.1, § 11; spec « Évolution : faire
// évoluer un calque », « le bandeau et les étapes »), each one step of the history built on the level's view: « Faire
// évoluer » on one layer or several — on the strip's selection of several frames, from its first to its last (fewer
// than 3 frames: the window « Ajouter des images » asked first, the store's `ask` of kind `evolve`); otherwise the same
// window asks the length and the rate every time (`evolveLength`), from the current frame, the frames after it reused
// with their delays and the missing ones added at the end at that rate (a still project animated by it) —, then the
// editor on the « Fin », the layers chosen; a passage's options (the ease remembered for the next evolution), a step
// dragged, the evolution stopped keeping the current frame's state, the playhead to a step.
import {
  addMotionFrames,
  evolveFor,
  evolveRoom,
  framesThatFit,
  frameIndex,
  framesOf,
  motionCoverage,
  moveStep,
  setPassage,
  startMotions,
  stopMotion,
  MOTION_MIN_FRAMES,
  type DrawDocument,
  type EditorProfile,
  type Id,
  type EvolveStart,
  type OpResult,
  type PassagePatch,
} from '@slopesque/draw';
import { fitForAnimation } from '../anim/animate';
import { goToFrame, selectedFrames } from '../anim/selection';
import { currentMeasure } from '../fonts/measure';
import { frameIndexOf, levelDoc } from '../store/levels';
import { showAsk } from '../store/ask';
import type { EditorStore } from '../store/state';

/** Built on the level's view (its timeline, its layers as they are: never a frame's state). */
const LEVEL = { on: 'level' } as const;

/** The result applied, then the editor on the « Fin » (the frame and the strip's selection), the layers chosen, with
 *  Sélection (a drag moves the « Fin », whatever tool drew the layer). */
function started(store: EditorStore, ids: readonly Id[], r: OpResult<{ end: Id | null }>): boolean {
  const s = store.getState();
  if (!s.apply(r, { ...LEVEL, select: [...ids] }) || !r.ok || !r.end) return false;
  goToFrame(store, r.end);
  store.getState().setTool('select');
  return true;
}

/** « Faire évoluer » on layers of the open level (see the head comment); true when the evolution was made at once
 *  (false: a window asks first, or nothing was done). */
export function evolve(store: EditorStore, ids: readonly Id[]): boolean {
  const s = store.getState();
  const view = levelDoc(s);
  const layers = [...ids];
  const sel = view.timeline ? selectedFrames(view, s) : [];
  if (sel.length > 1) {
    const [from, to] = [sel[0], sel[sel.length - 1]];
    const covers = motionCoverage(view, from, to);
    if (covers >= MOTION_MIN_FRAMES)
      return started(store, ids, startMotions(view, ids, from, to, s.lastEase, s.profile));
    showAsk(store, { kind: 'evolve', layers, from, to, covers });
    return false;
  }
  const from = view.timeline ? (s.frame ?? framesOf(view)[0]?.id ?? null) : null;
  if (view.timeline && !from) return false;
  showAsk(store, { kind: 'evolveLength', layers, from });
  return false;
}

/** The answer of the window « Ajouter des images » asked without a strip's selection: the evolution over `count`
 *  frames from its « Début », the frames it adds of `ms` (null: closed); true when the evolution was made. */
export function answerEvolveLength(
  store: EditorStore,
  answer: { count: number; ms: number } | null,
  resize = false,
): boolean {
  const s = store.getState();
  const ask = s.ask?.kind === 'evolveLength' ? s.ask : null;
  if (ask) s.set({ ask: null });
  if (!ask || !answer) return false;
  // `resize`: a still canvas past an animation's side brought to it first (the limit note's « Réduire à 800 px »),
  // the evolution made in the same step.
  const base = levelDoc(s);
  const view = resize ? fitForAnimation(base, s.profile) : base;
  const r = evolveFor(view, ask.layers, ask.from, answer.count, answer.ms, s.lastEase, s.profile);
  const ok = started(store, ask.layers, r);
  if (!r.ok && r.refusal.kind === 'side') {
    const n = store.getState().notice;
    if (n) store.getState().set({ notice: { ...n, retry: () => retryEvolveLength(store, ask, answer) } });
  } else if (resize && ok) s.set({ notice: null });
  return ok;
}

/** The limit note's « Réduire à 800 px » on a refused « Faire évoluer »: the same answer again, the canvas reduced. */
function retryEvolveLength(
  store: EditorStore,
  ask: { kind: 'evolveLength'; layers: Id[]; from: Id | null },
  answer: { count: number; ms: number },
) {
  store.getState().set({ ask });
  answerEvolveLength(store, answer, true);
}

/** What an evolution covering `covers` frames from `start` does, its added frames of `ms`: the frames it covers
 *  (`wanted`, 2 at least; `count`, as many as the timeline takes), those added at the end of the strip, and whether
 *  frames it reuses keep a delay other than `ms`. */
export function evolvePlan(view: DrawDocument, start: EvolveStart, covers: number, ms: number, profile: EditorProfile) {
  const wanted = Math.max(2, Math.round(covers));
  const count = Math.min(wanted, evolveRoom(view, start, ms, profile));
  const added = start.still ? count : Math.max(0, count - 1 - start.after);
  const reused = start.still ? [] : framesOf(view).slice(start.from, start.from + count);
  return { wanted, count, added, keeps: reused.some(f => f.ms !== Math.round(ms)) };
}

/** The window's line for a plan: « Images 4 → 13 : 3 images ajoutées à la fin de la frise ; les images existantes
 *  gardent leur durée », « Images 1 → 10 : le dessin devient une animation », or that nothing more fits. */
export function evolveWords(start: EvolveStart, plan: ReturnType<typeof evolvePlan>): string {
  if (plan.count < 2) return 'Aucune image de plus ne tient dans la frise';
  const n = plan.added;
  const parts = [
    start.still ? 'le dessin devient une animation' : '',
    n && !start.still ? `${n} ${n > 1 ? 'images ajoutées' : 'image ajoutée'} à la fin de la frise` : '',
    plan.keeps ? 'les images existantes gardent leur durée' : '',
    plan.count < plan.wanted ? 'la frise n’en tient pas plus' : '',
  ].filter(Boolean);
  const span = `Images ${start.from + 1} → ${start.from + plan.count}`;
  return parts.length ? `${span} : ${parts.join(' ; ')}` : span;
}

/** « Ajouter des images »'s frames: an evolution covering `covers` frames of `ms`, the « Début » counted (1 s at 10
 *  per second, 10 frames: the « Début » and 9 more), as many as the timeline still takes. */
export function framesToAdd(view: DrawDocument, covers: number, ms: number, profile: EditorProfile) {
  const wanted = Math.max(1, Math.round(covers) - 1);
  return { wanted, fit: Math.min(wanted, framesThatFit(view, ms, profile)) };
}

/** « Ajouter » of the window: the frames inserted after the « Début », the evolution from it to the last of them
 *  (one step); « Garder ces images »: the evolution on the frames of the selection. */
export function answerEvolve(store: EditorStore, add: { count: number; ms: number } | null): boolean {
  const s = store.getState();
  const ask = s.ask?.kind === 'evolve' ? s.ask : null;
  if (ask) s.set({ ask: null });
  if (!ask) return false;
  const view = levelDoc(s);
  const start = (doc: DrawDocument, to: Id) => startMotions(doc, ask.layers, ask.from, to, s.lastEase, s.profile);
  if (!add) return started(store, ask.layers, start(view, ask.to));
  const r = addMotionFrames(view, ask.from, add.count, add.ms, s.profile);
  if (!r.ok) return s.apply(r, LEVEL);
  const last = r.ids[r.ids.length - 1];
  return !!last && started(store, ask.layers, start(r.doc, last));
}

/** A passage's options (the banner's « ▾ », a ◆'s menu); a chosen ease becomes the next evolution's. */
export function setPassageOf(store: EditorStore, id: Id, k: number, patch: PassagePatch) {
  const s = store.getState();
  if (levelDoc(s).layers.find(l => l.id === id)?.locked) return;
  s.apply(setPassage(levelDoc(s), id, k, patch), LEVEL);
  if (patch.ease) store.getState().set({ lastEase: patch.ease });
}

/** The ✕ of the banner: the evolution gone, the layer keeping its state on the current frame. */
export function stopEvolution(store: EditorStore, id: Id) {
  const s = store.getState();
  const index = frameIndexOf(s);
  if (index !== null) s.apply(stopMotion(levelDoc(s), id, index, { measure: currentMeasure() }), LEVEL);
}

/** The playhead to step k of the layer's evolution (the frame and the strip's selection). */
export function goToStep(store: EditorStore, id: Id, k: number) {
  const s = store.getState();
  const view = levelDoc(s);
  const frame = view.layers.find(l => l.id === id)?.motion?.keys[k]?.frame;
  if (frame && frameIndex(view, frame) >= 0) goToFrame(store, frame);
}

/** Step k dragged to frame index `to` (a ◆ on the span bar: one step for the whole drag, `gesture`). */
export function dragStep(store: EditorStore, id: Id, k: number, to: number, gesture: boolean) {
  const s = store.getState();
  const view = levelDoc(s);
  const frame = framesOf(view)[to]?.id;
  if (frame) s.apply(moveStep(view, id, k, frame), { ...LEVEL, gesture: gesture ? `step:${id}:${k}` : undefined });
}
