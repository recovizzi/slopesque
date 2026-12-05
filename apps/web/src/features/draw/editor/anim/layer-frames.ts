// A layer and the frames (spec draw-app « Animation : plages et mixage dans les images »; animation.md § 2.3), pure:
// what the « ⋯ » of a non-animated layer offers in an animated project — the row « Visible : sur la sélection | sur
// toutes » (the model's `setSpan` on the strip's selection, `clearSpan`), « Mixer dans l'animation » on the scope's
// frames (`mixIntoFrames`: stamped into an animated layer's cells, then out of the list; a composition flattened
// into them, levels/bake.ts) —, and the operations themselves, on the layers the menu acts on (bottom first). Nothing for a profile
// without animation, a still document, or an animated layer among them.
import {
  clearSpan,
  frameIndex,
  framesOf,
  mixIntoFrames,
  planCompIntoFrames,
  setSpan,
  spanIndices,
  type DrawDocument,
  type EditorProfile,
  type Id,
  type Layer,
} from '@slopesque/draw';
import { rangeText } from './selection';

export interface FrameMenuModel {
  /** The row « Visible : sur la sélection | sur toutes »: what the layers show now (null: another span), and the
   *  selection it would set (« 8 → 20 », for the tip). */
  visible: { now: 'selection' | 'all' | null; selection: string };
  /** « Mixer dans l'animation (8 → 20) »: on the scope's frames. */
  mix: string;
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

/** What a layer's span shows of `selection`: its span is exactly those frames, or it has none (every frame). */
function visibleNow(doc: DrawDocument, layers: readonly Layer[], selection: readonly Id[]) {
  const first = frameIndex(doc, selection[0]);
  const last = frameIndex(doc, selection[selection.length - 1]);
  const at = (l: Layer) => {
    const s = spanIndices(doc, l);
    if (s === 'all') return 'all';
    return s !== 'none' && s.from === first && s.to === last ? 'selection' : null;
  };
  const now = layers.map(at);
  return now.every(n => n === now[0]) ? now[0] : null;
}

/** The entries of a layer's « ⋯ » about the frames: the scope's frames (mixing), the strip's selection (its span). */
export function frameMenu(
  doc: DrawDocument,
  ids: readonly Id[],
  profile: EditorProfile,
  scope: { frames: readonly Id[]; selection: readonly Id[] },
): FrameMenuModel | null {
  const all = framesOf(doc);
  if (!profile.animation || !all.length || !scope.frames.length || !scope.selection.length) return null;
  const layers = doc.layers.filter(l => ids.includes(l.id));
  if (!layers.length || layers.some(l => l.kind === 'frames')) return null;
  const every = all.map(f => f.id);
  // a composition is flattened into the cells (levels/bake.ts), the others stamped
  const comp = layers.length === 1 && layers[0].kind === 'comp';
  const mixed = comp ? !!planCompIntoFrames(doc, layers[0].id, every) : mixInto(doc, ids, every) !== doc;
  const where =
    scope.frames.length === all.length
      ? 'toutes les images'
      : `${scope.frames.length > 1 ? '' : 'image '}${rangeText(doc, scope.frames)}`;
  return {
    visible: { now: visibleNow(doc, layers, scope.selection), selection: rangeText(doc, scope.selection) },
    mix: `Mixer dans l’animation (${where})`,
    mixReason: mixed
      ? null
      : doc.layers.some(l => l.kind === 'frames')
        ? 'Calque animé verrouillé'
        : 'Pas de calque animé',
  };
}
