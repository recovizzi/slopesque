// The layers panel's words and choices (spec « Calques », « Mixer, combiner, pixelliser »), pure: each kind's icon, a
// row's detail (« Forme », « 4 traits », « 24 images », « gommé »), the count (« 7/10 »), a click on a row, the
// chosen layers moved up or down one step, and what the « ⋯ » of a layer offers for the chosen layers and the profile.
import {
  isMasked,
  LAYER_NAMES,
  lowerLayer,
  planMix,
  planPixelise,
  raiseLayer,
  type DrawDocument,
  type EditorProfile,
  type Id,
  type Layer,
  type LayerKind,
  type MixReason,
} from '@slopesque/draw';
import type { IconName } from '../../../../design';

export const KIND_ICONS: Readonly<Record<LayerKind, IconName>> = {
  vector: 'penTool',
  shape: 'shapes',
  text: 'textTool',
  ink: 'inkLayer',
  image: 'image',
  frames: 'film',
  zone: 'blurArea',
  comp: 'layers',
  rich: 'textTool',
};

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Under a layer's name: what it is (its kind, its strokes, its frames; a composition: its frames, « 12 images » —
 *  how it plays is in its « ⋯ »), and « gommé » when it has a mask. */
export function layerDetail(l: Layer, doc: DrawDocument): string {
  const what =
    l.kind === 'ink'
      ? plural(l.strokes.length, 'trait', 'traits')
      : l.kind === 'frames'
        ? plural(doc.timeline?.frames.length ?? 1, 'image', 'images')
        : l.kind === 'comp'
          ? plural(l.timeline.frames.length, 'image', 'images')
          : LAYER_NAMES[l.kind];
  return l.mask.length ? `${what} · gommé` : what;
}

/** « 7/10 », and whether the limit is reached. */
export const layerCount = (doc: DrawDocument, limit: number) => ({
  text: `${doc.layers.length}/${limit}`,
  full: doc.layers.length >= limit,
});

/** How a click on a row was made: Ctrl / Cmd (`add`), Maj (`range`), both, or neither. */
export interface RowClick {
  add: boolean;
  range: boolean;
}

/** A click on a row: this layer alone; with Ctrl (or Cmd), added to (or taken from) the chosen ones; with Maj, every
 *  layer of `order` (the list as shown) from the last chosen one — the anchor, the selection's last — to this one;
 *  with both, that range added to the chosen ones. The anchor stays the last of the selection, so Maj + clicks in a
 *  row each take their range from the same layer. Without an anchor in `order`, Maj alone chooses this layer. */
export function chooseLayer(
  selection: readonly string[],
  id: string,
  click: RowClick,
  order: readonly string[],
): string[] {
  const anchor = order.indexOf(selection.at(-1) ?? '');
  const to = order.indexOf(id);
  if (click.range && anchor >= 0 && to >= 0) {
    const [from, end] = anchor < to ? [anchor, to] : [to, anchor];
    const span = order.slice(from, end + 1);
    if (anchor < to) span.reverse(); // the anchor last
    return click.add ? [...selection.filter(x => !span.includes(x)), ...span] : span;
  }
  if (!click.add) return [id];
  return selection.includes(id) ? selection.filter(x => x !== id) : [...selection, id];
}

/** The chosen layers one step up (1: towards the top, Alt+↑) or down (−1); a layer against the end — or against a
 *  chosen one that could not move — stays, so a block of chosen layers moves together. */
export function stepLayers(doc: DrawDocument, ids: readonly Id[], dir: 1 | -1): DrawDocument {
  const chosen = doc.layers.filter(l => ids.includes(l.id)).map(l => l.id);
  if (dir > 0) chosen.reverse();
  let next = doc;
  let wall = dir > 0 ? doc.layers.length : -1;
  for (const id of chosen) {
    const i = next.layers.findIndex(l => l.id === id);
    if (i + dir === wall) wall = i;
    else next = dir > 0 ? raiseLayer(next, id) : lowerLayer(next, id);
  }
  return next;
}

/** Why « Mixer », « Combiner » or « Pixelliser » can't be done (a tooltip: a label, not a sentence). */
export const MIX_REASONS: Readonly<Record<MixReason, string>> = {
  few: '2 calques montrés au moins',
  locked: 'Un calque est verrouillé',
  frames: 'Calque animé',
  zone: 'Zone floue',
  spans: 'Plages différentes',
  disabled: 'Pas dans ce profil',
  'vectors-only': 'Vecteurs seulement',
  empty: 'Rien de dessiné',
};

/** « Mixer » (Ctrl+E, the « Calque » section) by what it makes of the chosen layers — apart from « Mixer dans
 *  l'animation » (the « Animation » section), which draws one layer into the animated layer's frames —, its tooltip
 *  saying what it does (« … » when a confirmation follows). Refused: « Mixer les calques choisis », greyed. */
const MIX_WORDS: Readonly<Record<ReturnType<typeof planMix>['kind'], { label: string; tip: string }>> = {
  vector: { label: 'Mixer en un vecteur', tip: 'Fait un seul vecteur des calques choisis' },
  boolean: { label: 'Mixer en un vecteur', tip: 'Fait un seul vecteur des calques choisis' },
  raster: { label: 'Mixer en une image', tip: 'Fait une seule image des calques choisis' },
  bake: {
    label: 'Mixer en une animation…',
    tip: 'Fait un seul calque animé des calques choisis, figé image par image',
  },
  refused: { label: 'Mixer les calques choisis', tip: '' },
};

/** The tooltip of a baked mix of an evolving layer: its evolution is kept, frozen. */
const BAKE_EVOLUTION_TIP =
  'Fait un seul calque animé des calques choisis : l’évolution y est gardée, figée image par image';

/** An entry of the menu; `reason`: why it is disabled (null: it can be done). */
interface MenuEntry {
  reason: string | null;
}

/** What the « ⋯ » of a layer offers for the layers it acts on (an entry null: not in the menu). */
export interface LayerMenuModel {
  /** The layers it acts on (bottom first): the chosen ones when the row is one of several chosen, else the row. */
  ids: Id[];
  /** Its head: « 2 calques », or the layer's name. */
  head: string;
  /** « Mixer en un vecteur » / « une image » / « une animation… » and its tooltip (null: the profile does not mix). */
  mix: (MenuEntry & { label: string; tip: string }) | null;
  /** The « Combiner » row (null: the profile has no booleans). */
  combine: MenuEntry | null;
  pixelise: MenuEntry | null;
  /** « Bloquer / Débloquer les proportions »: one picture (`locked`: its ratio is locked now). */
  ratio: { locked: boolean } | null;
  raise: boolean;
  lower: boolean;
  /** One layer: it can be renamed. */
  rename: boolean;
}

/** A picture as it is: pixelising it would change nothing. */
const plainImage = (l: Layer) => l.kind === 'image' && !isMasked(l) && !l.effects.length && l.opacity === 1;

const entry = (reason: MixReason | null): MenuEntry => ({ reason: reason && MIX_REASONS[reason] });

/** The layers a row's « ⋯ » acts on. */
const menuTargets = (doc: DrawDocument, selection: readonly Id[], row: Id): Id[] =>
  selection.includes(row) && selection.length > 1
    ? doc.layers.filter(l => selection.includes(l.id)).map(l => l.id)
    : [row];

export function layerMenu(
  doc: DrawDocument,
  selection: readonly Id[],
  row: Id,
  profile: EditorProfile,
  level: DrawDocument = doc,
): LayerMenuModel {
  const ids = menuTargets(doc, selection, row);
  const one = ids.length === 1 ? doc.layers.find(l => l.id === ids[0]) : undefined;
  const { mix } = profile;
  let mixEntry: LayerMenuModel['mix'] = null;
  if (mix.vector || mix.raster) {
    // what varies in time is seen on the level (`level`: the frame view `doc` shows an evolving layer still)
    const baked = planMix(level, ids, profile);
    const plan = baked.kind === 'bake' ? baked : planMix(doc, ids, profile);
    const evolves = plan.kind === 'bake' && level.layers.some(l => plan.sources.includes(l.id) && l.motion);
    const words = MIX_WORDS[plan.kind];
    const reason = entry(plan.kind === 'refused' ? plan.reason : null).reason;
    mixEntry = { label: words.label, tip: reason ?? (evolves ? BAKE_EVOLUTION_TIP : words.tip), reason };
  }
  let combine: MenuEntry | null = null;
  if (mix.booleans) {
    const plan = planMix(doc, ids, profile, { op: 'union' });
    combine = entry(plan.kind === 'refused' ? plan.reason : null);
  }
  let pixelise: MenuEntry | null = null;
  if (mix.raster && one && one.kind !== 'frames' && one.kind !== 'zone' && one.kind !== 'comp' && !plainImage(one)) {
    const plan = planPixelise(doc, one.id, profile);
    pixelise = entry(plan.kind === 'refused' ? plan.reason : null);
  }
  return {
    ids,
    head: one ? (one.kind === 'comp' ? `${one.name} · composition` : one.name) : `${ids.length} calques`,
    mix: mixEntry,
    combine,
    pixelise,
    ratio: one && (one.kind === 'image' || one.kind === 'frames') ? { locked: one.t.lockRatio } : null,
    raise: stepLayers(doc, ids, 1) !== doc,
    lower: stepLayers(doc, ids, -1) !== doc,
    rename: !!one,
  };
}

/** The layers « Mixer… » chooses: those of the kind that could not be added, when it is worth mixing them. */
export function mixCandidates(doc: DrawDocument, profile: EditorProfile, kind: LayerKind | null) {
  const mixes = profile.mix.vector || profile.mix.raster;
  const same = kind ? doc.layers.filter(l => l.kind === kind && !l.locked) : [];
  return mixes && same.length > 1 ? same.map(l => l.id) : [];
}
