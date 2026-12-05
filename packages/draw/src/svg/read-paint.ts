// Reading an SVG's paints (openspec add-draw-app, « Importer, coller, déposer »): a `fill` or `stroke` value — none, a
// colour (hex, rgb(), rgba(), hsl(), hsla(), the CSS names, currentColor), or a reference to a gradient of the file
// (`url(#id)`, its own fallback after it) —, and its opacity folded into the colour's alpha. Never a reference outside
// the file: `url(http…)` is no paint (its fallback, else none).
import { formatColour, parseColour } from '../colour.js';
import type { Rgba } from '../types.js';
import { NAMED_COLOURS } from './named-colours.js';

export type SvgPaint =
  { kind: 'none' } | { kind: 'colour'; colour: Rgba } | { kind: 'ref'; id: string; fallback: SvgPaint | null };

/** SVG's initial fill, and its initial `color` (currentColor). */
export const SVG_BLACK: Rgba = '#000000ff';

const HSL = /^hsla?\(\s*([-+\d.]+)(?:deg)?\s*[,\s]\s*([\d.]+)%\s*[,\s]\s*([\d.]+)%\s*(?:[,/]\s*([\d.]+%?)\s*)?\)$/i;

function hsl(s: string): Rgba | null {
  const m = HSL.exec(s);
  if (!m) return null;
  const h = (((Number(m[1]) % 360) + 360) % 360) / 360,
    sat = Math.min(1, Number(m[2]) / 100),
    l = Math.min(1, Number(m[3]) / 100);
  const a = m[4] === undefined ? 1 : m[4].endsWith('%') ? parseFloat(m[4]) / 100 : Number(m[4]);
  if (![h, sat, l, a].every(Number.isFinite)) return null;
  const q = l < 0.5 ? l * (1 + sat) : l + sat - l * sat,
    p = 2 * l - q;
  const ch = (t: number) => {
    const u = t < 0 ? t + 1 : t > 1 ? t - 1 : t;
    const v = u < 1 / 6 ? p + (q - p) * 6 * u : u < 1 / 2 ? q : u < 2 / 3 ? p + (q - p) * (2 / 3 - u) * 6 : p;
    return v * 255;
  };
  return formatColour({ r: ch(h + 1 / 3), g: ch(h), b: ch(h - 1 / 3), a: Math.min(1, Math.max(0, a)) });
}

/** A colour of the file ('#rrggbbaa'); `current`: what currentColor is. Null when it is not one. */
export function svgColour(value: string, current: Rgba): Rgba | null {
  const s = value.trim().toLowerCase();
  if (s === 'currentcolor') return current;
  if (s === 'transparent') return '#00000000';
  const named = NAMED_COLOURS.get(s);
  if (named) return `#${named}ff`;
  return parseColour(s) ?? hsl(s);
}

/** A `fill` or `stroke` value; null when it cannot be read (the property is then as if not given). */
export function svgPaint(value: string, current: Rgba): SvgPaint | null {
  const s = value.trim();
  if (s === 'none') return { kind: 'none' };
  const ref = /^url\(\s*(['"]?)#([^'")\s]+)\1\s*\)\s*(.*)$/i.exec(s);
  if (ref) return { kind: 'ref', id: ref[2]!, fallback: ref[3] ? svgPaint(ref[3], current) : null };
  const outside = /^url\([^)]*\)\s*(.*)$/i.exec(s);
  if (outside) return outside[1] ? svgPaint(outside[1], current) : { kind: 'none' };
  const colour = svgColour(s, current);
  return colour ? { kind: 'colour', colour } : null;
}

/** An opacity (`0.5`, `50%`), clamped to 0–1; null when it is not one. */
export function svgOpacity(value: string): number | null {
  const s = value.trim();
  const n = s.endsWith('%') ? parseFloat(s) / 100 : Number(s);
  return Number.isFinite(n) && s !== '' ? Math.min(1, Math.max(0, n)) : null;
}

/** The colour with its alpha multiplied by `k` (the opacities of the element and its groups). */
export function fadeColour(c: Rgba, k: number): Rgba {
  if (k >= 1) return c;
  const a = parseInt(c.slice(7, 9), 16) / 255;
  return `${c.slice(0, 7)}${Math.round(Math.max(0, a * k) * 255)
    .toString(16)
    .padStart(2, '0')}`;
}
