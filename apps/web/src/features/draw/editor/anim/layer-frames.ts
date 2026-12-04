// A layer and the frames (spec draw-app « Animation : plages et mixage dans les images »; animation.md § 2.3), pure:
// what the « ⋯ » of a non-animated layer offers in an animated project — « Visible sur la sélection (8 → 20) » (the
// model's `setSpan`), « Visible sur toutes les images » (`clearSpan`) when it has a span, « Mixer dans l'animation »
// on the strip's selection or on every frame (`mixIntoFrames`: stamped into an animated layer's cells, then out of
// the list) —, and the operations themselves, on the layers the menu acts on (bottom first). Nothing for a profile
// without animation, a still document, or an animated layer among them.
import {
  clearSpan,
  framesOf,
  mixIntoFrames,
  setSpan,
  type DrawDocument,
  type EditorProfile,
  type Id,
} from '@slopesque/draw';
import { rangeText } from './selection';

export interface FrameMenuModel {
  /** « Visible sur la sélection (8 → 20) ». */
  span: string;
  /** One of them has a span: « Visible sur toutes les images ». */
  clear: boolean;
  /** « Mixer dans l'animation (8 → 20) »: on the selection (null: the selection is every frame, see `mixAll`). */
  mix: string | null;
  /** Why the layers can't be mixed into the frames (null: they can). */
  mixReason: string | null;
}

/** The layers' span set to the selection (one step for all of them). */
export function spanOn(doc: DrawDocument, ids: readonly Id[], frames: readonly Id[]): DrawDocument {
  return ids.reduce((d, id) => setSpan(d, id, frames), doc);
}

/** The layers visible on every frame again. */
export const spanOff = (doc: DrawDocument, ids: readonly Id[]) => ids.reduce((d, id) => clearSpan(d, id), doc);

/** The layers mixed into the given frames, bottom first (the same document when none can be). */
export function mixInto(doc: DrawDocument, ids: readonly Id[], frames: readonly Id[]): DrawDocument {
  return ids.reduce((d, id) => mixIntoFrames(d, id, frames), doc);
}

export function frameMenu(
  doc: DrawDocument,
  ids: readonly Id[],
  profile: EditorProfile,
  frames: readonly Id[],
): FrameMenuModel | null {
  const all = framesOf(doc);
  if (!profile.animation || !all.length || !frames.length) return null;
  const layers = doc.layers.filter(l => ids.includes(l.id));
  if (!layers.length || layers.some(l => l.kind === 'frames')) return null;
  const range = `(${rangeText(doc, frames)})`;
  const every = frames.length === all.length;
  const mixed =
    mixInto(
      doc,
      ids,
      all.map(f => f.id),
    ) !== doc;
  return {
    span: `Visible sur la sélection ${range}`,
    clear: layers.some(l => l.span !== null),
    mix: every ? null : `Mixer dans l’animation ${range}`,
    mixReason: mixed
      ? null
      : doc.layers.some(l => l.kind === 'frames')
        ? 'Calque animé verrouillé'
        : 'Pas de calque animé',
  };
}
