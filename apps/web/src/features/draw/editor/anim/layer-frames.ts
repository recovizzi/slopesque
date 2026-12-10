// A layer and the frames (spec draw-app « Animation : plages et mixage dans les images »), pure:
// what the « ⋯ » of a non-animated layer offers in an animated project — « Visible sur les images 8 → 20 » (the
// layers given the scope's frames: the model's `setSpan`, or `clearSpan` for « Toutes »), « Mixer dans l'animation »
// (`mixIntoFrames`: stamped into an animated layer's cells, then out of the list; a composition flattened into them,
// levels/bake.ts) —, and the operations themselves, on the layers the menu acts on (bottom first). A plain layer is
// mixed into the scope's frames; an evolving one into every frame it shows on (its span), whatever the scope
// (`EVOLUTION_WHOLE`), its label saying which. Nothing for a profile without animation, a still document, or an
// animated layer among them.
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
  /** « Mixer dans l'animation (images 8 → 20) »: the frames it draws the layers into (`mixFrames`). */
  mix: string;
  /** What it does, in its tooltip (apart from « Mixer », which makes the chosen layers one). */
  mixTip: string;
  /** Why the layers can't be mixed into the frames (null: they can). */
  mixReason: string | null;
}

/** The layers' span set to the selection (one step for all of them). */
export function spanOn(doc: DrawDocument, ids: readonly Id[], frames: readonly Id[]): DrawDocument {
  return ids.reduce((d, id) => setSpan(d, id, frames), doc);
}

/** The layers visible on every frame again. */
export const spanOff = (doc: DrawDocument, ids: readonly Id[]) => ids.reduce((d, id) => clearSpan(d, id), doc);

/** « Mixer dans l'animation » of an evolving layer draws its state of every frame it shows on (its span), whatever
 *  the scope (spec decision 38, to be confirmed by the user); false: the scope's frames, like any layer. */
export const EVOLUTION_WHOLE = true;

/** Does the layer take its own frames (its span) rather than the scope's? */
const ownFrames = (l: Layer | undefined) => EVOLUTION_WHOLE && !!l?.motion;

/** The frames « Mixer dans l'animation » draws the layer `id` into: the scope's, or for an evolving layer every frame
 *  it shows on (`EVOLUTION_WHOLE`). */
export function mixFrames(doc: DrawDocument, id: Id, scope: readonly Id[]): readonly Id[] {
  const layer = doc.layers.find(l => l.id === id);
  if (!layer || !ownFrames(layer)) return scope;
  const s = spanIndices(doc, layer);
  const all = framesOf(doc).map(f => f.id);
  return s === 'all' ? all : s === 'none' ? [] : all.slice(s.from, s.to + 1);
}

/** Do the layers all follow the scope (none takes its own frames)? « Aussi sur » is only offered then. */
export const followScope = (doc: DrawDocument, ids: readonly Id[]) =>
  !doc.layers.some(l => ids.includes(l.id) && ownFrames(l));

/** The layers mixed into their frames (`mixFrames` from the scope's), bottom first, their texts measured as the
 *  canvas shows them (the same document when none can be). */
export function mixInto(doc: DrawDocument, ids: readonly Id[], scope: readonly Id[]): DrawDocument {
  const measure = currentMeasure();
  return ids.reduce((d, id) => mixIntoFrames(d, id, mixFrames(doc, id, scope), undefined, { measure }), doc);
}

/** The tooltip of « Mixer dans l'animation »: a plain layer, an evolving one (its state of each frame). */
const MIX_INTO_TIPS = {
  plain: 'Dessine le calque dans le calque animé, sur ces images, puis le retire de la liste',
  evolving:
    'Dessine le calque dans le calque animé, son état sur chaque image de son évolution, puis le retire de la liste',
} as const;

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
  const where = (frames: readonly Id[]) =>
    frames.length === all.length
      ? 'toutes les images'
      : `${frames.length > 1 ? 'images' : 'image'} ${rangeText(doc, frames)}`;
  const own = layers.filter(ownFrames).map(l => mixFrames(doc, l.id, scope.frames));
  const words = !own.length
    ? where(scope.frames)
    : own.length === layers.length && own.every(f => where(f) === where(own[0]))
      ? where(own[0])
      : `${where(scope.frames)} ; évolutions entières`;
  return {
    visible: {
      label: `Visible sur ${framesWords(doc, scope.frames, scope.all)}`,
      on: visibleOn(doc, layers, scope.frames, scope.all),
    },
    mix: `Mixer dans l’animation (${words})`,
    mixTip: own.length ? MIX_INTO_TIPS.evolving : MIX_INTO_TIPS.plain,
    mixReason: mixed
      ? null
      : doc.layers.some(l => l.kind === 'frames')
        ? 'Calque animé verrouillé'
        : 'Pas de calque animé',
  };
}
