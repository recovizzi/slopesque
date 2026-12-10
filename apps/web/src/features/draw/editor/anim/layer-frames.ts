// A layer and the frames (spec draw-app « Animation : plages et mixage dans les images »), pure:
// what the « ⋯ » of a non-animated layer offers in an animated project — « Visible sur les images 8 → 20 » (the
// layers given the scope's frames: the model's `setSpan`, or `clearSpan` for « Toutes »), « Mixer dans l'animation »
// on the scope's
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
import { currentMeasure } from '../fonts/measure';
import { rangeText } from './selection';

export interface FrameMenuModel {
  /** « Visible sur les images 8 → 20 » (the scope's frames; « l'image 5 », « toutes les images »), and whether the
   *  layers are already visible there exactly (the entry checked). */
  visible: { label: string; on: boolean };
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

/** The layers mixed into the given frames, bottom first, their texts measured as the canvas shows them (the same
 *  document when none can be). */
export function mixInto(doc: DrawDocument, ids: readonly Id[], frames: readonly Id[]): DrawDocument {
  return ids.reduce((d, id) => mixIntoFrames(d, id, frames, undefined, { measure: currentMeasure() }), doc);
}

/** Are the layers visible on exactly `frames` (all of the timeline: no span)? */
function visibleOn(doc: DrawDocument, layers: readonly Layer[], frames: readonly Id[], all: boolean) {
  const first = frameIndex(doc, frames[0]);
  const last = frameIndex(doc, frames[frames.length - 1]);
  return layers.every(l => {
    const s = spanIndices(doc, l);
    if (all) return s === 'all';
    return typeof s === 'object' && s.from === first && s.to === last;
  });
}

/** « toutes les images », « l'image 5 », « les images 8 → 20 ». */
function framesWords(doc: DrawDocument, frames: readonly Id[], all: boolean) {
  if (all) return 'toutes les images';
  return `${frames.length > 1 ? 'les images' : 'l’image'} ${rangeText(doc, frames)}`;
}

/** The entries of a layer's « ⋯ » about the frames, on the scope's frames (`all`: the scope is « Toutes »). */
export function frameMenu(
  doc: DrawDocument,
  ids: readonly Id[],
  profile: EditorProfile,
  scope: { frames: readonly Id[]; all: boolean },
): FrameMenuModel | null {
  const all = framesOf(doc);
  if (!profile.animation || !all.length || !scope.frames.length) return null;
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
    visible: {
      label: `Visible sur ${framesWords(doc, scope.frames, scope.all)}`,
      on: visibleOn(doc, layers, scope.frames, scope.all),
    },
    mix: `Mixer dans l’animation (${where})`,
    mixReason: mixed
      ? null
      : doc.layers.some(l => l.kind === 'frames')
        ? 'Calque animé verrouillé'
        : 'Pas de calque animé',
  };
}
