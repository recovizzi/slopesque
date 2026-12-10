// The evolution as the editor shows it (openspec add-draw-motion, design.md § 5.1, § 11; spec « Évolution : le bandeau
// et les étapes »), pure: the banner of the chosen evolving layer — its steps (« Début », « 2 », « 3 »…, « Fin »), the
// one the playhead is on, the evolution's one ease, the passage whose options « ▾ » opens (on a step: the one leaving
// it, on the last: the one arriving there; between two: the one under way), its sense and turns, a text's mode and the
// note « Formes
// trop différentes : fondu » —, and the way drawn on the canvas on a step (`MotionPreview`: the board's accent border,
// the trajectory, the rotation's arc and its words, the other step's ghost at 30 %).
import {
  countApplies,
  evolutionEase,
  framesOf,
  layerAt,
  layerBounds,
  passageAt,
  pathsFade,
  resolveTextMode,
  rotationArc,
  stepIndices,
  trajectory,
  type DrawDocument,
  type Ease,
  type EditorProfile,
  type Id,
  type Layer,
  type MotionKey,
  type TextMeasure,
  type TextMode,
  type TextPhase,
} from '@slopesque/draw';
import type { MotionPreview } from '../engine/types';

/** The six eases, in the menu's order, with their words. */
export const EASE_WORDS: Readonly<Record<Ease, string>> = {
  smooth: 'Douce',
  linear: 'Régulière',
  in: 'Accélère',
  out: 'Ralentit',
  back: 'Rebond',
  hold: 'D’un coup',
};
export const EASE_ORDER: readonly Ease[] = ['smooth', 'linear', 'in', 'out', 'back', 'hold'];

/** A text's modes, in the menu's order, with their words. */
export const TEXT_WORDS: Readonly<Record<TextMode, string>> = {
  auto: 'Automatique',
  count: 'Compteur',
  type: 'Machine à écrire',
  fade: 'Fondu',
  scramble: 'Brouillage',
};
export const TEXT_ORDER: readonly TextMode[] = ['auto', 'count', 'type', 'fade', 'scramble'];

/** The ghost of the other step: this see-through (the onion skin's). */
export const GHOST_OPACITY = 0.3;
/** The banner names the step the playhead is on by its rank (« 2 ») up to this many steps; beyond, « Étape 2/5 ». */
export const STEPS_SHOWN = 4;
/** THE switch of the banner's variant (decision 36): `false`, the two buttons alone (« ◆ Début | Suivant › »); `true`,
 *  the step's name between them (« ◆ Début | 2 | Suivant › »). `stepNav` takes it as a parameter defaulting to this. */
export const STEP_NAME_SHOWN = false;

/** A step's word: « Début », « Fin », or its rank between them. */
export const stepWord = (k: number, n: number) => (k === 0 ? 'Début' : k === n - 1 ? 'Fin' : `${k + 1}`);

/** A button of the banner's way through the steps (decision 36): the step it takes the playhead to; its words (full,
 *  and `short`: compact) and its tooltip; an end (« ◆ Début », « Fin ◆ »: pressed when the playhead is there) or a
 *  neighbour (« ‹ Précédent », « Suivant › »: a long press, or Maj, goes to the end). */
export interface StepNavButton {
  to: number;
  word: string;
  short: string;
  tip: string | null;
  end: boolean;
  pressed: boolean;
}

/** The banner's way through more than two steps: the button before, the name of where the playhead is (null: none, or
 *  the variant without names), the button after. */
export interface StepNav {
  before: StepNavButton;
  name: string | null;
  after: StepNavButton;
}

const START: Omit<StepNavButton, 'pressed'> = { to: 0, word: '◆ Début', short: '◆ Début', tip: null, end: true };
const BACK = { word: '‹ Précédent', short: '‹', tip: 'Étape d’avant — appui long ou Maj : le Début', end: false };
const NEXT = { word: 'Suivant ›', short: '›', tip: 'Étape d’après — appui long ou Maj : la Fin', end: false };

/** Where the playhead is among `n` steps (on step `step`; -1: between steps k and k + 1), in words: the step's rank
 *  (« 2 ») when there are up to four, on a step between the ends (the pressed end names itself; between two steps
 *  nothing); « Étape 2/5 » beyond four, « Étapes 2–3/5 » between two. */
function stepName(n: number, step: number, k: number): string | null {
  if (n > STEPS_SHOWN) return step >= 0 ? `Étape ${step + 1}/${n}` : `Étapes ${k + 1}–${k + 2}/${n}`;
  return step > 0 && step < n - 1 ? `${step + 1}` : null;
}

/** The banner's two buttons, with the step's name between them when `named` (decision 36), the one place of their words: on the left
 *  « ◆ Début » when the step before is the « Début » (pressed on it), else « ‹ Précédent » to the step before; on the
 *  right « Fin ◆ » or « Suivant › » the same. Between two steps, they go to those two, nothing pressed. */
export function stepNav(n: number, step: number, k: number, named = STEP_NAME_SHOWN): StepNav {
  const last = n - 1;
  const [prev, next] = step >= 0 ? [step - 1, step + 1] : [k, k + 1];
  return {
    before: prev <= 0 ? { ...START, pressed: step === 0 } : { ...BACK, to: prev, pressed: false },
    name: named ? stepName(n, step, k) : null,
    after:
      next >= last
        ? { to: last, word: 'Fin ◆', short: 'Fin ◆', tip: null, end: true, pressed: step === last }
        : { ...NEXT, to: next, pressed: false },
  };
}

interface StepButton {
  k: number;
  word: string;
  frame: Id;
  /** The playhead is on it. */
  on: boolean;
}

/** A text's mode as the banner says it: the chosen one, what « Automatique » plays, and whether « Compteur » applies. */
export interface TextChoice {
  mode: TextMode;
  plays: TextPhase;
  count: boolean;
}

export interface EvolutionModel {
  /** The evolving layer, as the level holds it. */
  layer: Layer;
  steps: StepButton[];
  /** The step the playhead is on (-1: another frame). */
  step: number;
  /** The passage whose options « ▾ » opens (from step k to step k + 1), and its first step's options. */
  k: number;
  key: MotionKey;
  /** The ease of the whole evolution (decision 37: its first step's). */
  ease: Ease;
  text: TextChoice | null;
  /** The passage's shapes are too different: a subpath fades (« Formes trop différentes : fondu »). */
  faded: boolean;
}

/** The evolving layer the banner is about: the one chosen alone, when the profile lets evolutions be edited and its
 *  steps are on the level's frames (null otherwise). */
export function evolutionOf(
  view: DrawDocument,
  index: number | null,
  selection: readonly Id[],
  profile: EditorProfile,
): EvolutionModel | null {
  if (!profile.animation?.evolution || index === null || selection.length !== 1) return null;
  const layer = view.layers.find(l => l.id === selection[0]);
  const at = layer ? stepIndices(view, layer) : [];
  const p = layer && at.length ? passageAt(view, layer, index) : null;
  if (!layer?.motion || !p || at.some(i => i < 0)) return null;
  const keys = layer.motion.keys;
  const frames = framesOf(view);
  const steps = keys.map((key, k) => ({ k, word: stepWord(k, keys.length), frame: key.frame, on: at[k] === index }));
  const [a, b] = [keys[p.k].pose, keys[p.k + 1].pose];
  const text =
    a.kind === 'text' && b.kind === 'text'
      ? { mode: a.mode, plays: resolveTextMode(a.text, b.text, a.mode), count: countApplies(a.text, b.text) }
      : null;
  const faded = a.kind === 'vector' && b.kind === 'vector' && pathsFade(a.items, b.items);
  const ease = evolutionEase(layer.motion);
  return frames.length ? { layer, steps, step: p.step, k: p.k, key: keys[p.k], ease, text, faded } : null;
}

/** « Texte : Automatique (Compteur) », « Texte : Fondu ». */
export const textWords = (t: TextChoice) =>
  t.mode === 'auto' ? `${TEXT_WORDS.auto} (${TEXT_WORDS[t.plays]})` : TEXT_WORDS[t.mode];

/** A rotation of more than a turn in words: « 1 tour + 90° », « 2 tours » (null: less than a turn). */
export function turnWords(sweep: number): string | null {
  const total = Math.abs(sweep);
  const turns = Math.floor((total + 1e-6) / 360);
  if (turns < 1) return null;
  const rest = Math.round(total - turns * 360);
  const head = `${turns} ${turns > 1 ? 'tours' : 'tour'}`;
  return rest > 0 ? `${head} + ${rest}°` : head;
}

/** The way drawn on the canvas when the playhead is on a step of the chosen evolving layer (null: elsewhere): the
 *  board's border, the trajectory, the arc of the passage's rotation (around the layer's origin, just outside it),
 *  and the other step — the one before, the « Début »'s the next — as a ghost. */
export function stepPreview(
  view: DrawDocument,
  evo: EvolutionModel,
  measure: TextMeasure,
): { motion: MotionPreview; ghost: Layer } | null {
  if (evo.step < 0) return null;
  const { layer } = evo;
  const at = stepIndices(view, layer);
  const shown = layerAt(view, layer, at[evo.step], { measure });
  const other = evo.step > 0 ? evo.step - 1 : 1;
  const ghostOf = layerAt(view, layer, at[other], { measure });
  const ghost = { ...ghostOf, opacity: ghostOf.opacity * GHOST_OPACITY, motion: null };
  const arc = rotationArc(layer.motion!, evo.k);
  const box = layerBounds(shown, measure, view.canvas) ?? { x: shown.t.x, y: shown.t.y, w: 0, h: 0 };
  const centre = { x: shown.t.x, y: shown.t.y };
  const reach = Math.max(
    ...[box.x, box.x + box.w].flatMap(x => [box.y, box.y + box.h].map(y => Math.hypot(x - centre.x, y - centre.y))),
  );
  const motion: MotionPreview = {
    path: trajectory(view, layer, { measure }).map(p => ({ x: p.x, y: p.y })),
    arc:
      arc && arc.travel
        ? { centre, radius: reach + 8, from: arc.from, sweep: arc.travel, words: turnWords(arc.travel) }
        : null,
    border: { x: 0, y: 0, w: view.canvas.width, h: view.canvas.height },
  };
  return { motion, ghost };
}

/** The frames in the middle of each passage of every evolution of the document (its own level; a frame where a
 *  colour passes by that one frame in eight may miss): what the GIF's palette samples too (design.md § 4). */
export function middleFrames(doc: DrawDocument): Id[] {
  const frames = framesOf(doc);
  const out = new Set<Id>();
  for (const l of doc.layers) {
    const at = stepIndices(doc, l);
    for (let k = 0; k + 1 < at.length; k++) {
      const mid = frames[Math.round((at[k] + at[k + 1]) / 2)];
      if (at[k] >= 0 && at[k + 1] > at[k] + 1 && mid) out.add(mid.id);
    }
  }
  return [...out];
}
