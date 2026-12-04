// An imported animation past the limits (spec draw-app « Animation : importer un GIF », design.md § 9): the model's
// admission (`admitAnimation`: 800 px, 150 frames, 20 s, 40 Mpx decoded — 20 on a modest device) and, beyond, the
// reduction window's question (ReduceWindow.tsx), asked once: reduce the size (checked), keep one frame in two, the
// cut completing what still does not fit — or the file's first picture as a still image.
import {
  admitAnimation,
  type Admission,
  type AnimFigures,
  type AnimInfo,
  type AnimLimits,
  type ReductionPlan,
  type SourceFrame,
} from '@slopesque/draw';
import type { EditorStore } from '../store/store';

/** What the window asks about: the animation as read, and the admission's plans. */
export type Refused = Extract<Admission, { fits: false }>;

/** The answer: a plan, the first picture as a still image, or nothing (cancelled). */
export type ReductionAnswer = { plan: ReductionPlan } | { still: true } | null;

export interface ReductionAsk {
  info: AnimInfo;
  admission: Refused;
  answer(a: ReductionAnswer): void;
}

/** What the animation becomes: its size and the pictures kept. */
export interface Admitted {
  w: number;
  h: number;
  kept: readonly SourceFrame[];
}

/** A modest device (`navigator.deviceMemory` ≤ 4, Chrome only): half the decoded pixels. */
export function modestDevice(nav: Navigator = navigator): boolean {
  const memory = (nav as Navigator & { deviceMemory?: number }).deviceMemory;
  return typeof memory === 'number' && memory <= 4;
}

/** « 212 images, 640 × 360 » */
export const figuresText = (f: AnimFigures) => `${f.frames} ${f.frames > 1 ? 'images' : 'image'}, ${f.w} × ${f.h}`;

/** « 212 images, 640 × 360 → 150 images, 640 × 360 » */
export const reductionLine = (from: AnimFigures, to: AnimFigures) => `${figuresText(from)} → ${figuresText(to)}`;

/** The plan of these choices (the admission offers the four). */
export const planOf = (a: Refused, resize: boolean, alternate: boolean): ReductionPlan =>
  a.plans.find(p => p.choice.resize === resize && p.choice.alternate === alternate) ?? a.plans[0]!;

/** The animation admitted as it is, or as the person chose in the window (`ask`); `still`: its first picture only;
 *  null: cancelled. */
export async function admit(
  info: AnimInfo,
  anim: AnimLimits,
  ask: (admission: Refused) => Promise<ReductionAnswer>,
  modest = modestDevice(),
): Promise<Admitted | 'still' | null> {
  const a = admitAnimation(info, anim, modest);
  if (a.fits) return { w: a.figures.w, h: a.figures.h, kept: a.kept };
  const answer = await ask(a);
  if (!answer) return null;
  if ('still' in answer) return 'still';
  const { figures, kept } = answer.plan;
  return { w: figures.w, h: figures.h, kept };
}

/** The editor's window asked (its store's `reduction`), its answer awaited. */
export const askInEditor = (store: EditorStore, info: AnimInfo) => (admission: Refused) =>
  new Promise<ReductionAnswer>(resolve =>
    store.setState({
      reduction: {
        info,
        admission,
        answer: a => {
          store.setState({ reduction: null });
          resolve(a);
        },
      },
    }),
  );
