// The advanced colour's effects (spec « Couleur avancée et effets »): each one ticked and set — Ombre (its blur, its
// offset, its colour), Dégradé (its angle, linear or radial; from the primary to the secondary), Flou (its radius),
// Vitré (its strength: the blur of what is under), Grain (its intensity, its size) —, for the chosen layers that can
// take it. Labels only (the help explains).
import { useState, type ReactNode } from 'react';
import type { EffectKind, EffectOf } from '@slopesque/draw';
import { Checkbox, ColorPicker, Pressable, Range, Segmented, cssVars } from '../../../../design';
import type { EffectDraft } from './colour-ops';

function Slider(p: {
  label: string;
  value: number;
  min: number;
  max: number;
  unit: string;
  disabled?: boolean;
  onChange: (n: number) => void;
}) {
  return (
    <label className="draw-effect-slider">
      <span>{p.label}</span>
      <Range min={p.min} max={p.max} value={p.value} disabled={p.disabled} aria-label={p.label} onChange={p.onChange} />
      <span className="draw-effect-value">
        {p.value}
        {p.unit}
      </span>
    </label>
  );
}

export interface EffectsPanelProps {
  kinds: readonly EffectKind[];
  draft: EffectDraft;
  onDraft: (d: EffectDraft) => void;
  /** A chosen layer can take this effect. */
  can: (kind: EffectKind) => boolean;
  /** No layer chosen. */
  none: boolean;
}

const NAMES: Record<EffectKind, string> = {
  shadow: 'Ombre',
  gradient: 'Dégradé',
  blur: 'Flou',
  glass: 'Vitré',
  grain: 'Grain',
};
/** The order of the rows. */
const ROWS: readonly EffectKind[] = ['shadow', 'gradient', 'blur', 'glass', 'grain'];

export function EffectsPanel({ kinds, draft, onDraft, can, none }: EffectsPanelProps) {
  const [shadowColour, setShadowColour] = useState(false);
  const set = <K extends EffectKind>(kind: K, patch: Partial<EffectOf<K>> & { on?: boolean }) => {
    const { on = draft[kind].on, ...rest } = patch;
    onDraft({ ...draft, [kind]: { on, effect: { ...draft[kind].effect, ...rest } } });
  };
  const settings = (kind: EffectKind): ReactNode => {
    switch (kind) {
      case 'shadow': {
        const e = draft.shadow.effect;
        return (
          <>
            <Slider
              label="Flou"
              value={e.blur}
              min={0}
              max={60}
              unit=" px"
              onChange={blur => set('shadow', { blur })}
            />
            <Slider
              label="Décalage X"
              value={e.dx}
              min={-40}
              max={40}
              unit=" px"
              onChange={dx => set('shadow', { dx })}
            />
            <Slider
              label="Décalage Y"
              value={e.dy}
              min={-40}
              max={40}
              unit=" px"
              onChange={dy => set('shadow', { dy })}
            />
            <span className="draw-effect-slider">
              <span>Couleur</span>
              <Pressable
                className="draw-effect-colour"
                style={cssVars({ 'draw-swatch': e.colour })}
                aria-label="Couleur de l’ombre"
                aria-expanded={shadowColour}
                onClick={() => setShadowColour(!shadowColour)}
              />
            </span>
            {shadowColour && (
              <ColorPicker
                value={e.colour}
                onChange={colour => set('shadow', { colour })}
                alpha
                label="Couleur de l’ombre"
                className="draw-effect-picker"
              />
            )}
          </>
        );
      }
      case 'gradient': {
        const e = draft.gradient.effect;
        return (
          <>
            <Slider
              label="Angle"
              value={e.angle}
              min={0}
              max={355}
              unit="°"
              disabled={e.radial}
              onChange={angle => set('gradient', { angle })}
            />
            <Segmented
              size="xs"
              label="Forme du dégradé"
              value={e.radial ? 'radial' : 'linear'}
              options={[
                { value: 'linear', label: 'Linéaire' },
                { value: 'radial', label: 'Radial' },
              ]}
              onChange={v => set('gradient', { radial: v === 'radial' })}
            />
          </>
        );
      }
      case 'blur':
        return (
          <Slider
            label="Rayon"
            value={draft.blur.effect.radius}
            min={0}
            max={40}
            unit=" px"
            onChange={radius => set('blur', { radius })}
          />
        );
      case 'glass':
        return (
          <Slider
            label="Force"
            value={draft.glass.effect.blur}
            min={0}
            max={40}
            unit=" px"
            onChange={blur => set('glass', { blur })}
          />
        );
      case 'grain': {
        const e = draft.grain.effect;
        return (
          <>
            <Slider
              label="Intensité"
              value={Math.round(e.amount * 100)}
              min={0}
              max={100}
              unit=" %"
              onChange={n => set('grain', { amount: n / 100 })}
            />
            <Slider
              label="Taille"
              value={e.size}
              min={1}
              max={8}
              unit=" px"
              onChange={size => set('grain', { size })}
            />
          </>
        );
      }
    }
  };
  return (
    <div className="draw-effects" role="group" aria-label="Effets">
      <b className="draw-effects-title">
        Effets{none && <span className="draw-effects-none"> · aucun calque choisi</span>}
      </b>
      {ROWS.filter(k => kinds.includes(k)).map(kind => {
        const usable = can(kind);
        const on = draft[kind].on && usable;
        return (
          <div key={kind} className="draw-effect">
            <Checkbox label={NAMES[kind]} checked={on} disabled={!usable} onChange={v => set(kind, { on: v })} />
            {on && <div className="draw-effect-settings">{settings(kind)}</div>}
          </div>
        );
      })}
    </div>
  );
}
