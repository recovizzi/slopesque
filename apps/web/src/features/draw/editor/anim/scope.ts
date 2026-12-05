// The strip's scope (spec draw-app « Frise : portée des actions »; design.md § 12), pure: which frames the next action
// goes to — `frame`, the current frame; `selection`, the strip's selection (« 8 → 20 »; one frame chosen: the current
// one); `all`, the whole timeline. The store keeps the open level's scope (`scope`, back to `selection` at each
// opening of a project); the brush and the eraser on an animated layer, « Mixer dans l'animation », « Durée… » and
// the strip's « ⋯ » all take their frames from `scopeFrames`.
import { framesOf, frameIndex, type DrawDocument, type Id } from '@slopesque/draw';
import type { FrameKeys } from '../store/store';
import { selectedFrames } from './selection';

export type Scope = 'frame' | 'selection' | 'all';

/** The scope's choices, in the strip's order (the words of the segmented control). */
export const SCOPES: readonly { value: Scope; label: string; title: string }[] = [
  { value: 'frame', label: 'Image', title: 'Agir sur l’image courante' },
  { value: 'selection', label: 'Sélection', title: 'Agir sur les images choisies' },
  { value: 'all', label: 'Toutes', title: 'Agir sur toutes les images' },
];

/** The frames an action goes to, in the timeline's order (none: a still document). */
export function scopeFrames(doc: DrawDocument, scope: Scope, frame: Id | null, frameKeys: FrameKeys | null): Id[] {
  if (scope === 'all') return framesOf(doc).map(f => f.id);
  const current = frame && frameIndex(doc, frame) >= 0 ? [frame] : [];
  if (scope === 'frame') return current;
  const chosen = selectedFrames(doc, { frame, frameKeys });
  return chosen.length === 1 && current.length ? current : chosen;
}
