// The effects of layers (spec « Couleur avancée et effets »): set one on the chosen layers, take it off, read it.
// A layer holds at most one effect of each kind, in a fixed order — the glass (painted under the layer), the
// gradient (a paint), the grain (over the layer's picture), the blur, then the shadow — the order the engine paints
// them in (a canvas filters, then shadows what it filtered) and the SVG writes them (its filters chain in the order
// of the effects; glass and grain have no SVG). Which layers take which effect: a gradient and a glass go on what
// has paints (shapes, vectors, texts, ink: the glass is under their paints, its tint); the grain, the blur and the
// shadow go on any layer but a blurring zone (itself a blur of what is under it). Locked layers stay as they are.
import type { DrawDocument, Effect, EffectKind, Id, Layer, Palette } from '../types.js';
import { paintColour } from '../palette.js';
import { updateLayers } from '../layer-update.js';

/** The order of a layer's effects. */
export const EFFECT_ORDER: readonly EffectKind[] = ['glass', 'gradient', 'grain', 'blur', 'shadow'];

export type EffectOf<K extends EffectKind> = Extract<Effect, { kind: K }>;

const PAINTED = new Set<Layer['kind']>(['shape', 'vector', 'text', 'ink']);

/** The layer can hold this kind of effect. */
export const takesEffect = (l: Pick<Layer, 'kind'>, kind: EffectKind) =>
  kind === 'gradient' || kind === 'glass' ? PAINTED.has(l.kind) : l.kind !== 'zone';

/** The layer's effect of this kind, if it has one. */
export const effectOf = <K extends EffectKind>(l: Pick<Layer, 'effects'>, kind: K): EffectOf<K> | undefined =>
  l.effects.find((e): e is EffectOf<K> => e.kind === kind);

/** A new effect's settings: a soft shadow down and to the right, a small blur, a gradient from the primary colour to
 *  the secondary (« Aucune »: transparent), top to bottom, a frosted glass, a light fine grain. */
export function defaultEffect<K extends EffectKind>(
  kind: K,
  palette: Pick<Palette, 'primary' | 'secondary'>,
): EffectOf<K>;
export function defaultEffect(kind: EffectKind, palette: Pick<Palette, 'primary' | 'secondary'>): Effect {
  switch (kind) {
    case 'shadow':
      return { kind, dx: 4, dy: 6, blur: 12, colour: '#00000066' };
    case 'blur':
      return { kind, radius: 4 };
    case 'gradient':
      return { kind, from: paintColour(palette.primary), to: paintColour(palette.secondary), angle: 90, radial: false };
    case 'glass':
      return { kind, blur: 10 };
    case 'grain':
      return { kind, amount: 0.3, size: 2 };
  }
}

const same = (a: Effect, b: Effect) => {
  const x: Record<string, unknown> = a;
  const y: Record<string, unknown> = b;
  return Object.keys(x).length === Object.keys(y).length && Object.keys(x).every(k => x[k] === y[k]);
};

/** The effects with this one in its place (its kind's settings replaced). */
function placed(effects: readonly Effect[], e: Effect): Effect[] {
  const rest = effects.filter(f => f.kind !== e.kind);
  const rank = EFFECT_ORDER.indexOf(e.kind);
  const at = rest.findIndex(f => EFFECT_ORDER.indexOf(f.kind) > rank);
  return at < 0 ? [...rest, e] : [...rest.slice(0, at), e, ...rest.slice(at)];
}

/** The effect on each chosen layer that takes it (the same document when every one already has it so). */
export const setEffect = (doc: DrawDocument, ids: readonly Id[], e: Effect) =>
  updateLayers(doc, l => {
    if (!ids.includes(l.id) || l.locked || !takesEffect(l, e.kind)) return l;
    const had = effectOf(l, e.kind);
    if (had && same(had, e)) return l;
    return { ...l, effects: placed(l.effects, e) };
  });

/** The chosen layers' effect of this kind taken off. */
export const removeEffect = (doc: DrawDocument, ids: readonly Id[], kind: EffectKind) =>
  updateLayers(doc, l =>
    ids.includes(l.id) && !l.locked && effectOf(l, kind)
      ? { ...l, effects: l.effects.filter(e => e.kind !== kind) }
      : l,
  );

/** Each kind listed set on (an effect) or taken off (null) the chosen layers, in one change: the advanced colour's
 *  « Appliquer ». */
export function applyEffects(
  doc: DrawDocument,
  ids: readonly Id[],
  effects: Partial<{ [K in EffectKind]: EffectOf<K> | null }>,
): DrawDocument {
  let d = doc;
  for (const kind of EFFECT_ORDER) {
    const e = effects[kind];
    if (e === undefined) continue;
    d = e === null ? removeEffect(d, ids, kind) : setEffect(d, ids, e);
  }
  return d;
}
