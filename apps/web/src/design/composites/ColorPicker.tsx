// A colour picker written for the library (openspec add-draw-app, ui-library « Sélecteur de couleur »; no dependency:
// its sheet is ours, on the tokens): the square of saturation and value, the hue's slider, the opacity's (`alpha`),
// and the code (« Code hexa ») next to a preview on the checkerboard. Controlled by its parent: `value` is read as
// `#rrggbbaa` (or `#rrggbb`, `#rgb`, `#rgba`), `onChange` gets `#rrggbbaa` (lowercase). Each part is named and says
// its value; the arrows move it (Shift: a big step), the pointer sets it. A code is taken as soon as it is whole (6 or
// 8 digits; 3 or 4 on Enter or on leaving the field); a code that cannot be one is marked (`aria-invalid`) and ignored.
// The hue is kept while the colour has none (a grey, black). Its colours — the square, the sliders, the
// checkerboard — come from the value (--cp-hue, --cp-solid, --cp-color) and the tokens (--pure-white, --pure-black,
// --checker-1, --checker-2), never a colour written out. The quick colours, the last ones and the eyedropper are the
// owner's (Dessin), around it.
// Props: value, onChange, alpha (the opacity's slider, and 8 digits in the field), label (the group's name, « Couleur »
// by default), className (placement, its width). CSS: color-picker.css; custom property --color-picker-plane (the
// square's height, 150px). Classes: `.color-picker` and its parts (`-plane`, `-slider`, `-hue`, `-alpha`, `-knob`,
// `-foot`, `-preview`, `-hex`).
import { useState, type KeyboardEvent } from 'react';
import { cls, cssVars } from '../cls';
import { TextInput } from '../primitives/TextInput';
import { clampHsva, formatHex, hsvaHex, parseHex, rgbaToHsva, type Hsva, type Rgba } from './color';
import { Plane, Slider } from './color-parts';

export interface ColorPickerProps {
  /** The colour, `#rrggbbaa` (`#rrggbb`, `#rgb`, `#rgba` are read too). */
  value: string;
  /** The colour chosen, `#rrggbbaa` in lowercase. */
  onChange: (value: string) => void;
  /** The opacity's slider, and the code with its 2 digits of opacity. */
  alpha?: boolean;
  /** The group's name, for screen readers. */
  label?: string;
  className?: string;
}

const NONE: Rgba = { r: 0, g: 0, b: 0, a: 1 }; // an unreadable value: black
/** The hues around the circle, the hue slider's track. */
const SPECTRUM = `linear-gradient(to right, ${[0, 60, 120, 180, 240, 300, 360].map(h => `hsl(${h} 100% 50%)`).join(', ')})`;
const WHOLE = /^#?(?:[0-9a-f]{6}|[0-9a-f]{8})$/i;
/** Text that no more typing can make a code: a character out of place, or too many digits. */
const hopeless = (text: string) => !/^#?[0-9a-f]{0,8}$/i.test(text.trim());

export function ColorPicker({ value, onChange, alpha = false, label = 'Couleur', className }: ColorPickerProps) {
  const rgba = parseHex(value) ?? NONE,
    hex = formatHex(rgba);
  // the hue, saturation and value set here, kept while the parent gives back their colour (a grey keeps its hue)
  const [held, setHeld] = useState<Hsva | null>(null);
  const [draft, setDraft] = useState<{ text: string; wrong: boolean } | null>(null);
  const c = held && hsvaHex(held) === hex ? held : rgbaToHsva(rgba);
  const set = (next: Partial<Hsva>) => {
    const n = clampHsva({ ...c, ...next });
    setHeld(n);
    onChange(hsvaHex(n));
  };
  const take = (code: Rgba) => {
    setHeld(rgbaToHsva(code));
    onChange(formatHex(code));
  };
  const typed = (text: string) => {
    const code = WHOLE.test(text.trim()) ? parseHex(text) : null;
    if (code) take(code);
    setDraft({ text, wrong: hopeless(text) });
  };
  const commit = (text: string, leaving: boolean) => {
    const code = parseHex(text);
    if (code) take(code);
    setDraft(code || leaving ? null : { text, wrong: true });
  };
  const key = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    commit(e.currentTarget.value, false);
  };
  const solid = hex.slice(0, 7),
    pct = Math.round(c.a * 100);
  return (
    <div
      className={cls('color-picker', className)}
      role="group"
      aria-label={label}
      style={cssVars({
        'cp-hue': `hsl(${Math.round(c.h)} 100% 50%)`,
        'cp-solid': solid,
        'cp-color': hex,
        'cp-spectrum': SPECTRUM,
        'cp-x': c.s,
        'cp-y': 1 - c.v,
      })}
    >
      <Plane s={c.s} v={c.v} onPick={(s, v) => set({ s, v })} />
      <Slider
        className="color-picker-hue"
        label="Teinte"
        value={c.h}
        max={360}
        text={`${Math.round(c.h)}°`}
        style={cssVars({ at: c.h / 360 })}
        onPick={h => set({ h })}
      />
      {alpha && (
        <Slider
          className="color-picker-alpha"
          label="Opacité"
          value={pct}
          max={100}
          text={`${pct} %`}
          style={cssVars({ at: c.a })}
          onPick={a => set({ a: a / 100 })}
        />
      )}
      <div className="color-picker-foot">
        <span className="color-picker-preview" aria-hidden="true" />
        <TextInput
          className="color-picker-hex"
          mono
          aria-label="Code hexa"
          spellCheck={false}
          autoComplete="off"
          value={draft?.text ?? (alpha ? hex : solid)}
          aria-invalid={draft?.wrong || undefined}
          onChange={e => typed(e.target.value)}
          onKeyDown={key}
          onBlur={e => draft && commit(e.target.value, true)}
        />
      </div>
    </div>
  );
}
