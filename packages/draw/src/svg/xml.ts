// Writing XML safely: every text and every attribute escaped (a person's text, a layer's colour, a font's name — none
// is trusted), the characters XML 1.0 forbids dropped (control characters, lone surrogates, U+FFFE, U+FFFF), numbers
// rounded and never « NaN », colours split into an opaque hex and an opacity (SVG 1.1 readers know no #rrggbbaa).
import type { Rgba } from '../types.js';

const allowed = (c: number) =>
  c === 0x9 ||
  c === 0xa ||
  c === 0xd ||
  (c >= 0x20 && c <= 0xd7ff) ||
  (c >= 0xe000 && c <= 0xfffd) ||
  (c >= 0x10000 && c <= 0x10ffff);

/** The string without the characters XML 1.0 forbids (a lone surrogate is one). */
export function xmlChars(s: string): string {
  let out = '';
  for (const ch of s) if (allowed(ch.codePointAt(0) ?? 0)) out += ch;
  return out;
}

/** Text content: & < > escaped. */
export const escapeText = (s: string) => xmlChars(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** An attribute's value (between double quotes): also the quotes, and the white space a parser would normalise. */
export const escapeAttr = (s: string) =>
  escapeText(s)
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
    .replace(/\t/g, '&#9;')
    .replace(/\n/g, '&#10;')
    .replace(/\r/g, '&#13;');

/** A number for a file: rounded to `digits` decimals, no « -0 », 0 for a non-finite one. */
export function num(n: number, digits = 2): string {
  if (!Number.isFinite(n)) return '0';
  const k = 10 ** digits;
  const r = Math.round(n * k) / k;
  return String(r === 0 ? 0 : r);
}

export type AttrValue = string | number | null | undefined;

/** ` name="value"` for each attribute given (null and undefined left out; numbers through `num`, 3 decimals). */
export function attrs(a: Readonly<Record<string, AttrValue>>): string {
  let out = '';
  for (const [k, v] of Object.entries(a)) {
    if (v === null || v === undefined) continue;
    out += ` ${k}="${escapeAttr(typeof v === 'number' ? num(v, 3) : v)}"`;
  }
  return out;
}

/** An element: empty (`<a/>`) without children. Children are already-written XML. */
export const el = (name: string, a: Readonly<Record<string, AttrValue>>, children = '') =>
  children ? `<${name}${attrs(a)}>${children}</${name}>` : `<${name}${attrs(a)}/>`;

const RGBA = /^#[0-9a-f]{8}$/i;

/** A colour as an opaque hex and its opacity (null when opaque); anything else as it is (escaped by `attrs`). */
export function colour(c: Rgba): { hex: string; opacity: number | null } {
  if (!RGBA.test(c)) return { hex: c, opacity: null };
  const a = parseInt(c.slice(7, 9), 16) / 255;
  return { hex: c.slice(0, 7).toLowerCase(), opacity: a >= 1 ? null : Math.round(a * 1000) / 1000 };
}

/** The `fill` (or `stroke`) attributes of a paint: none, or its colour and opacity. */
export function paint(role: 'fill' | 'stroke', c: Rgba | null): Record<string, AttrValue> {
  if (c === null) return { [role]: 'none' };
  const { hex, opacity } = colour(c);
  return { [role]: hex, [`${role}-opacity`]: opacity };
}

/** A string for a CSS string literal between double quotes. */
export const cssString = (s: string) =>
  xmlChars(s)
    .replace(/[\\"]/g, m => `\\${m}`)
    .replace(/[\n\r\f]/g, ' ');
