// « Animer » (animation.md § 2.5; the round button of a still project, anim/AnimateButton.tsx): the project becomes
// an animation — the model's `makeAnimated`: one frame of the initial delay, an empty animated layer « Animation » on
// top, chosen —, one step. A canvas larger than an animation's side is refused (`side`): the limit note offers
// « Réduire à 800 px », which brings the canvas to that side first (its format kept, the content anchored at the
// centre, as « Toile et format » does) in the same step.
import { fitSide, makeAnimated, setFormat, type DrawDocument, type EditorProfile } from '@slopesque/draw';
import type { EditorStore } from '../store/store';
import { rootDoc } from '../store/levels';

/** The canvas brought to the animation's side (the same document when it holds). */
export function fitForAnimation(doc: DrawDocument, profile: EditorProfile): DrawDocument {
  const anim = profile.animation;
  if (!anim) return doc;
  const { format, width, height } = doc.canvas;
  const capped = { ...profile, limits: { ...profile.limits, side: anim.side } };
  return setFormat(doc, format, capped, format === 'free' ? fitSide({ width, height }, anim.side) : undefined);
}

/** « Animer »; `resize`: the canvas brought to the animation's side first. True when the project is animated. */
export function animate(store: EditorStore, resize = false): boolean {
  const s = store.getState();
  const doc = resize ? fitForAnimation(rootDoc(s), s.profile) : rootDoc(s);
  const r = makeAnimated(doc, s.profile);
  if (resize && r.ok) s.set({ notice: null });
  // the canvas may be resized: the whole tree (« Animer » is offered at the project's level only)
  return s.apply(r, r.ok && r.layer ? { select: [r.layer], on: 'root' } : { adding: 'frames', on: 'root' });
}
