// What the colour bar, its swatches and the advanced colour do to the document (the model's operations put together),
// and the advanced colour's state: the effects being set (`EffectDraft`), started from the chosen layers' own, and its
// preview on the checkerboard (the same paints and filters as the engine, in CSS).
import {
  applyEffects,
  defaultEffect,
  effectOf,
  recolour,
  rememberColour,
  setColour,
  type ColourRole,
  type DrawDocument,
  type EffectKind,
  type EffectOf,
  type Id,
  type Layer,
  type Palette,
  type Rgba,
} from '@slopesque/draw';

/** The colour of a role chosen: the palette's, and the chosen layers' paints of that role (the colour rule). */
export const pickColour = (doc: DrawDocument, ids: readonly Id[], role: ColourRole, colour: Rgba) =>
  recolour(setColour(doc, role, colour), ids, role, colour);

/** Each effect of the advanced colour: on or off, and its settings (kept while it is off). */
export type EffectDraft = { [K in EffectKind]: { on: boolean; effect: EffectOf<K> } };

/** The effects as the chosen layers have them (the first one with some), the others at their default settings. */
export function draftOf(layers: readonly Layer[], palette: Palette): EffectDraft {
  const source = layers.find(l => l.effects.length > 0) ?? layers[0];
  const entry = <K extends EffectKind>(kind: K) => {
    const had = source && effectOf(source, kind);
    return { on: !!had, effect: had ?? defaultEffect(kind, palette) };
  };
  return { gradient: entry('gradient'), blur: entry('blur'), shadow: entry('shadow') };
}

/** The two colours with the one being edited. */
const edited = (palette: Palette, role: ColourRole, colour: Rgba) => ({ ...palette, [role]: colour });

/** « Appliquer »: the colour (the palette, the chosen layers by the rule, the recent ones), then the effects the
 *  profile allows on the chosen layers — set, or taken off — the gradient from the primary to the secondary. */
export function applyAdvanced(
  doc: DrawDocument,
  ids: readonly Id[],
  role: ColourRole,
  colour: Rgba,
  draft: EffectDraft,
  kinds: readonly EffectKind[],
): DrawDocument {
  const d = rememberColour(pickColour(doc, ids, role, colour), colour);
  if (!ids.length) return d;
  const p = d.palette;
  const take = <K extends EffectKind>(kind: K, e: EffectOf<K>) =>
    kinds.includes(kind) ? (draft[kind].on ? e : null) : undefined;
  return applyEffects(d, ids, {
    gradient: take('gradient', { ...draft.gradient.effect, from: p.primary, to: p.secondary }),
    blur: take('blur', draft.blur.effect),
    shadow: take('shadow', draft.shadow.effect),
  });
}

/** The preview's paint and filter (CSS): the colour or the gradient over the box (CSS angles start upwards: the
 *  model's 0°, left to right, is CSS's 90°), the blur (a standard deviation) then the shadow (a blur radius: twice
 *  its deviation, as a canvas' `shadowBlur`). */
export function previewLook(palette: Palette, role: ColourRole, colour: Rgba, draft: EffectDraft) {
  const p = edited(palette, role, colour);
  const g = draft.gradient;
  const fill = !g.on
    ? colour
    : g.effect.radial
      ? `radial-gradient(circle farthest-corner, ${p.primary}, ${p.secondary})`
      : `linear-gradient(${g.effect.angle + 90}deg, ${p.primary}, ${p.secondary})`;
  const filters: string[] = [];
  if (draft.blur.on) filters.push(`blur(${draft.blur.effect.radius}px)`);
  if (draft.shadow.on) {
    const s = draft.shadow.effect;
    filters.push(`drop-shadow(${s.dx}px ${s.dy}px ${s.blur}px ${s.colour})`);
  }
  return { fill, filter: filters.join(' ') || 'none' };
}
