// Colours: the document keeps '#rrggbbaa' (lowercase); the editor reads what a person types or pastes (#rgb, #rgba,
// #rrggbb, #rrggbbaa, rgb(), rgba()) and shows the hex and the opacity apart.
import type { Rgba } from './types.js';

/** Channels 0–255, alpha 0–1. */
export interface ColourParts {
  r: number;
  g: number;
  b: number;
  a: number;
}

const byte = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
const hex2 = (n: number) => byte(n).toString(16).padStart(2, '0');

/** '#rrggbbaa' from channels (rounded, clamped). */
export function formatColour({ r, g, b, a }: ColourParts): Rgba {
  return `#${hex2(r)}${hex2(g)}${hex2(b)}${hex2(a * 255)}`;
}

const HEX = /^#?([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const FUNC = /^rgba?\(\s*([\d.]+%?)\s*[,\s]\s*([\d.]+%?)\s*[,\s]\s*([\d.]+%?)\s*(?:[,/]\s*([\d.]+%?)\s*)?\)$/i;

const channel = (s: string) => (s.endsWith('%') ? (parseFloat(s) / 100) * 255 : parseFloat(s));
const alpha = (s: string | undefined) => (s === undefined ? 1 : s.endsWith('%') ? parseFloat(s) / 100 : parseFloat(s));

/** A typed or pasted colour as '#rrggbbaa'; null when it is not one. */
export function parseColour(input: string): Rgba | null {
  const s = input.trim();
  const h = HEX.exec(s);
  if (h) {
    let d = h[1].toLowerCase();
    if (d.length <= 4) d = [...d].map(c => c + c).join('');
    return d.length === 6 ? `#${d}ff` : `#${d}`;
  }
  const f = FUNC.exec(s);
  if (!f) return null;
  const [r, g, b, a] = [channel(f[1]), channel(f[2]), channel(f[3]), alpha(f[4])];
  if ([r, g, b, a].some(n => !Number.isFinite(n)) || a > 1 || r > 255 || g > 255 || b > 255) return null;
  return formatColour({ r, g, b, a });
}

/** The channels of a document colour. */
export function colourParts(c: Rgba): ColourParts {
  const n = (i: number) => parseInt(c.slice(i, i + 2), 16);
  return { r: n(1), g: n(3), b: n(5), a: n(7) / 255 };
}

/** '#rrggbb' (what the code field shows; the opacity apart). */
export const opaqueHex = (c: Rgba) => c.slice(0, 7);

/** The same colour with another opacity (0–1). */
export const withAlpha = (c: Rgba, a: number): Rgba =>
  formatColour({ ...colourParts(c), a: Math.max(0, Math.min(1, a)) });
