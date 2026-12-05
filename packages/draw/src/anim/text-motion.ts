// How a text goes from one step to the next (openspec add-draw-motion, design.md § 5.4). « Automatique » chooses from
// the two texts: « Compteur » when they are equal once their numbers are taken out (as many numbers), else « Machine à
// écrire » when they share a non-empty start or one is empty, else « Fondu ». Chosen by hand: Compteur (when it
// applies), Machine à écrire, Fondu, « Brouillage ».
// - Compteur: each number goes from its start value to its end value, rounded to the most decimals of the two, with
//   the end's decimal separator.
// - Machine à écrire: by GRAPHEME (an emoji whole): the start's end erased down to the shared start, then the end's
//   written, at a constant speed; the layout is the WHOLE text of the phase (the start while erasing, the end while
//   writing), the graphemes still to come painted transparent (`reveal`): no word jumps to another line.
// - Fondu: the two texts over each other (the recipe draws both; anim/interpolate.ts).
// - Brouillage: from left to right, the end's grapheme k settles at e ≥ (k + 1) / n; before, a character drawn by a
//   DETERMINISTIC chance (seeded by the layer's and the frame's ids), spaces kept: playback and exports agree.
import type { TextMode } from '../types.js';

/** The mode a passage plays (`auto` resolved). */
export type TextPhase = Exclude<TextMode, 'auto'>;

const NUMBER = /-?\d+(?:[.,]\d+)?/g;

const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
/** The graphemes of a text (an emoji, a letter and its accents: one each). */
export const graphemes = (s: string): string[] => Array.from(segmenter.segment(s), x => x.segment);

/** Does « Compteur » apply: the same text once the numbers are out, as many numbers? */
export function countApplies(from: string, to: string): boolean {
  const a = from.match(NUMBER) ?? [];
  const b = to.match(NUMBER) ?? [];
  return a.length === b.length && from.replace(NUMBER, '\u0000') === to.replace(NUMBER, '\u0000');
}

/** How many graphemes the two texts share at their start. */
function sharedStart(a: readonly string[], b: readonly string[]): number {
  let n = 0;
  while (n < a.length && n < b.length && a[n] === b[n]) n++;
  return n;
}

/** The mode a passage from `from` to `to` plays with the chosen `mode` (« Compteur » chosen where it does not apply:
 *  as « Automatique »). */
export function resolveTextMode(from: string, to: string, mode: TextMode): TextPhase {
  if (mode !== 'auto' && (mode !== 'count' || countApplies(from, to))) return mode;
  if (countApplies(from, to)) return 'count';
  if (!from || !to || sharedStart(graphemes(from), graphemes(to)) > 0) return 'type';
  return 'fade';
}

const decimals = (n: string) => n.split(/[.,]/)[1]?.length ?? 0;
const separator = (n: string) => (n.includes(',') ? ',' : n.includes('.') ? '.' : null);
const value = (n: string) => Number(n.replace(',', '.'));

/** One number on its way (e: eased progress, past 1 for « Rebond »). */
function countNumber(a: string, b: string, e: number): string {
  const places = Math.max(decimals(a), decimals(b));
  const sep = separator(b) ?? separator(a) ?? '.';
  let s = (value(a) + (value(b) - value(a)) * e).toFixed(places);
  if (Number(s) === 0) s = s.replace('-', '');
  return sep === '.' ? s : s.replace('.', sep);
}

/** « Compteur »: the end's text with each number at its value on the way. */
export function countText(from: string, to: string, e: number): string {
  const a = from.match(NUMBER) ?? [];
  let k = 0;
  return to.replace(NUMBER, b => countNumber(a[k++] ?? b, b, e));
}

/** « Machine à écrire » at e: the text laid out (the phase's whole text) and how many of its graphemes are painted
 *  (null: all of them). */
export function typeText(from: string, to: string, e: number): { text: string; reveal: number | null } {
  const s = graphemes(from);
  const t = graphemes(to);
  const c = sharedStart(s, t);
  const erase = s.length - c;
  const total = erase + t.length - c;
  if (!total) return { text: to, reveal: null };
  const u = Math.max(0, Math.min(1, e)) * total;
  const [text, all, shown] =
    u < erase ? [from, s.length, s.length - Math.floor(u)] : [to, t.length, c + Math.floor(u - erase)];
  return { text, reveal: shown >= all ? null : shown };
}

const POOL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789#$%&*+=?@';

/** FNV-1a, 32 bits: the same string, the same number, on every device. */
function hash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

/** « Brouillage » at e: the end's graphemes, those not settled yet drawn by chance from `seed` (spaces kept). */
export function scrambleText(to: string, e: number, seed: string): string {
  const t = graphemes(to);
  const n = t.length;
  return t.map((g, k) => (e >= (k + 1) / n || /^\s+$/.test(g) ? g : POOL[hash(`${seed}:${k}`) % POOL.length])).join('');
}

/** The first n graphemes of a text. */
export const firstGraphemes = (s: string, n: number) => graphemes(s).slice(0, n).join('');
