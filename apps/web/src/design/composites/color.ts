// ColorPicker's colours, without the DOM: a hexadecimal code read and written (`#rgb`, `#rgba`, `#rrggbb`,
// `#rrggbbaa`), and the hue / saturation / value (and opacity) the picker's parts set.

/** Red, green, blue (0 → 255) and opacity (0 → 1). */
export interface Rgba {
  r: number;
  g: number;
  b: number;
  a: number;
}
/** Hue (0 → 360°), saturation and value (0 → 1), opacity (0 → 1). */
export interface Hsva {
  h: number;
  s: number;
  v: number;
  a: number;
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** A code of 3, 4, 6 or 8 hexadecimal digits, `#` optional, case ignored; null if it is none. */
export function parseHex(text: string): Rgba | null {
  const m = /^#?([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(text.trim());
  if (!m) return null;
  let d = m[1]!;
  if (d.length <= 4) d = [...d].map(c => c + c).join('');
  const byte = (i: number) => parseInt(d.slice(i, i + 2), 16);
  return { r: byte(0), g: byte(2), b: byte(4), a: d.length === 8 ? byte(6) / 255 : 1 };
}

const hex2 = (n: number) =>
  Math.round(clamp(n, 0, 255))
    .toString(16)
    .padStart(2, '0');

/** `#rrggbbaa` (lowercase), or `#rrggbb` without `alpha`. */
export const formatHex = ({ r, g, b, a }: Rgba, alpha = true) =>
  `#${hex2(r)}${hex2(g)}${hex2(b)}${alpha ? hex2(a * 255) : ''}`;

export function hsvaToRgba({ h, s, v, a }: Hsva): Rgba {
  const f = (n: number) => {
    const k = (n + h / 60) % 6;
    return 255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1)));
  };
  return { r: f(5), g: f(3), b: f(1), a };
}

export function rgbaToHsva({ r, g, b, a }: Rgba): Hsva {
  const [R, G, B] = [r / 255, g / 255, b / 255],
    max = Math.max(R, G, B),
    d = max - Math.min(R, G, B);
  let h = 0;
  if (d) h = max === R ? ((G - B) / d) % 6 : max === G ? (B - R) / d + 2 : (R - G) / d + 4;
  return { h: (h * 60 + 360) % 360, s: max ? d / max : 0, v: max, a };
}

/** The `#rrggbbaa` of a hue, saturation, value and opacity. */
export const hsvaHex = (c: Hsva) => formatHex(hsvaToRgba(c));

/** A hue / saturation / value / opacity kept in its bounds. */
export const clampHsva = ({ h, s, v, a }: Hsva): Hsva => ({
  h: clamp(h, 0, 360),
  s: clamp(s, 0, 1),
  v: clamp(v, 0, 1),
  a: clamp(a, 0, 1),
});
