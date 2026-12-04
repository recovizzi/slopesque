// The Paquets de cartes app's rules without a view (openspec: add-decks-app): the cards' order and names, a new
// creation's name, where imported files go (by the number in their name, else to the free cards), the framing of a
// picture in a card (its zoom and its place, the crop sent), the weight shown.
import {
  CARD_SHAPES,
  DECK_NAME_MAX,
  TRUMP_CARDS,
  type CardCrop,
  type CardShape,
  type DeckView,
} from '@slopesque/shared';

/** The cards of a set in the game's order: the Excuse (0), then 1 … 21. */
export const ORDER = Array.from({ length: TRUMP_CARDS }, (_, i) => i);
export const cardName = (n: number) => (n ? `Atout ${n}` : 'Excuse');
/** How many cards of a creation have a picture. */
export const drawn = (d: { cards: Record<string, unknown> }) => Object.keys(d.cards).length;

const WHAT: Record<DeckView['kind'], string> = { trumps: 'Atouts', back: 'Dos', bots: 'Robots' };
/** A new creation's name: « Atouts de Hugo », « Dos de Hugo », « Robots de Hugo », numbered after the first
 *  (« Atouts de Hugo 2 »). */
export function newName(kind: DeckView['kind'], me: string, taken: readonly string[]) {
  const base = `${WHAT[kind]} de ${me || 'moi'}`.slice(0, DECK_NAME_MAX - 3);
  if (!taken.includes(base)) return base;
  for (let i = 2; ; i++) if (!taken.includes(`${base} ${i}`)) return `${base} ${i}`;
}

/** The card a file names: « excuse » → 0, a number 1 … 21 (« atout-7.png » → 7), else null. */
export function namedCard(file: string): number | null {
  if (/excuse/i.test(file)) return 0;
  const n = Number(/(\d{1,2})/.exec(file)?.[1] ?? NaN);
  return n >= 1 && n <= 21 ? n : null;
}

/** Where imported files go: each one to the card its name says, the others to the cards without a picture in order
 *  (the 1 first, the Excuse last), then over the first cards again; a card already there is replaced. */
export function placeFiles(names: readonly string[], taken: readonly number[]): number[] {
  const used = new Set(taken),
    named = names.map(namedCard);
  for (const n of named) if (n !== null) used.add(n);
  const order = [...ORDER.slice(1), 0],
    rest = [...order.filter(n => !used.has(n)), ...order];
  let next = 0;
  return named.map(n => n ?? rest[next++ % rest.length]!);
}

/** A picture's framing in a card: its zoom (1: it just covers the card, up to 3) and the share of its overflow left
 *  out on the left and at the top (0 … 1: 0.5 centred). */
export interface Framing {
  zoom: number;
  fx: number;
  fy: number;
}
export const CENTRED: Framing = { zoom: 1, fx: 0.5, fy: 0.5 };
export const ZOOM = { min: 1, max: 3 };
interface Size {
  w: number;
  h: number;
}

/** The picture placed over an area of this shape: its size and its offset (from the area's top-left). */
export function placed(img: Size, area: Size, f: Framing) {
  const s = Math.max(area.w / img.w, area.h / img.h) * f.zoom,
    w = img.w * s,
    h = img.h * s;
  return { w, h, x: -(w - area.w) * f.fx, y: -(h - area.h) * f.fy };
}

/** What the framing keeps of the picture, in fractions of it (the crop sent with an animation, drawn for a still). */
export function cropOf(img: Size, area: Size, f: Framing): CardCrop {
  const p = placed(img, area, f);
  const fit = (v: number) => Math.min(1, Math.max(0, v));
  return { x: fit(-p.x / p.w), y: fit(-p.y / p.h), w: fit(area.w / p.w), h: fit(area.h / p.h) };
}

/** A framing moved by a drag of (dx, dy) in the area's units. */
export function dragged(img: Size, area: Size, f: Framing, dx: number, dy: number): Framing {
  const p = placed(img, area, f),
    fit = (v: number) => Math.min(1, Math.max(0, v));
  return {
    ...f,
    fx: p.w > area.w ? fit(f.fx - dx / (p.w - area.w)) : 0.5,
    fy: p.h > area.h ? fit(f.fy - dy / (p.h - area.h)) : 0.5,
  };
}
export const zoomed = (f: Framing, zoom: number): Framing => ({
  ...f,
  zoom: Math.min(ZOOM.max, Math.max(ZOOM.min, zoom)),
});

/** A card's picture area in the card (viewBox 60 × 84): a trump's inside its white border, a back's whole card. */
export const AREAS: Record<CardShape, { x: number; y: number; w: number; h: number }> = {
  trump: { x: 3.5, y: 3.5, w: CARD_SHAPES.trump.w, h: CARD_SHAPES.trump.h },
  back: { x: 0, y: 0, w: CARD_SHAPES.back.w, h: CARD_SHAPES.back.h },
};

/** A weight in kB, as the app shows it: « 206,7 Ko ». */
export const ko = (bytes: number) => `${(bytes / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} Ko`;
