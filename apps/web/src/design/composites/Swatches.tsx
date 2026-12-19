// A row of colour swatches (a page's background, the colour of a book's text, a stage's): round buttons, the chosen
// one pressed and ringed; with `any`, a last swatch « Autre couleur » opens the ColorPicker in a Popover (ringed when
// the colour is none of the swatches). A swatch calls `onChange(colour)`; the picker calls `onChange(colour, true)`
// at each change (its changes: one step for the owner).
// Props: label (the group's name, and the picker's), swatches, value (null: none), onChange, any (the picker offered),
// swatchLabel (a swatch's name, « Couleur #c4e6fb » by default), className (placement).
// Sheet: swatches.css (`--swatches-size`, `--swatches-on`: its size and its ring; `--swatch`: a swatch's colour).
import { useState } from 'react';
import { cls, cssVars } from '../cls';
import { Pressable } from '../primitives/Pressable';
import { ColorPicker } from './ColorPicker';
import { Popover } from './Popover';

export interface SwatchesProps {
  label: string;
  /** At least one: the picker starts on the first when there is no colour. */
  swatches: readonly [string, ...string[]];
  value: string | null;
  onChange: (colour: string, picking?: boolean) => void;
  any?: boolean;
  swatchLabel?: (colour: string) => string;
  className?: string;
}

export function Swatches({
  label,
  swatches,
  value,
  onChange,
  any = false,
  swatchLabel = c => `Couleur ${c}`,
  className,
}: SwatchesProps) {
  const [picking, setPicking] = useState(false);
  const other = value !== null && !(swatches as readonly string[]).includes(value);
  return (
    <div className={cls('swatches', className)} role="group" aria-label={label}>
      {swatches.map(c => (
        <Pressable
          key={c}
          className={cls('swatch', value === c && 'is-on')}
          style={cssVars({ swatch: c })}
          aria-label={swatchLabel(c)}
          aria-pressed={value === c}
          onClick={() => onChange(c)}
        />
      ))}
      {any && (
        <Popover
          open={picking}
          onClose={() => setPicking(false)}
          className="swatches-pop"
          trigger={
            <Pressable
              className={cls('swatch', 'is-any', other && 'is-on')}
              aria-label="Autre couleur"
              aria-expanded={picking}
              onClick={() => setPicking(p => !p)}
            />
          }
        >
          <ColorPicker value={value ?? swatches[0]} onChange={c => onChange(c, true)} label={label} />
        </Popover>
      )}
    </div>
  );
}
