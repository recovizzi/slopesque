// Tarot robots, memory: what a seat knows from its view (fallen cards, voids, side), the unseen cards, who can beat.
import { winner, type TPlay, type TCard, type Tarot } from '../tarot.js';
import { SUITS, color, pts, type Color } from './base.js';

/** What a seat knows, from its view only. */
export interface Memory {
  me: string;
  t: Tarot;
  hand: TCard[];
  out: Set<string>; // fallen (played), or in my écart
  voids: Record<string, Set<Color>>; // a player who can't have this colour any more
  trumpCap: Record<string, number>; // … nor a trump above this rank
  us: (x: string) => boolean; // on my side (sure, or probable before the partner is known)
}

/** The plays so far: the tricks taken (in the view, all of them are there) and the trick on the table. */
function allTricks(t: Tarot): TPlay[][] {
  return [...Object.values(t.tricks).flat(), ...(t.trick.length ? [t.trick] : [])];
}

export function remember(t: Tarot, me: string): Memory {
  const hand = t.hands[me] ?? [],
    out = new Set<string>();
  const voids: Record<string, Set<Color>> = Object.fromEntries(t.seats.map(s => [s, new Set<Color>()]));
  const trumpCap: Record<string, number> = Object.fromEntries(t.seats.map(s => [s, 21]));
  for (const trick of allTricks(t)) {
    const lead = trick.find(p => p.card.kind !== 'excuse')?.card;
    let top = 0;
    for (const p of trick) {
      out.add(p.card.id);
      const c = p.card;
      if (lead && c.kind !== 'excuse' && p.by !== trick.find(q => q.card.kind !== 'excuse')!.by) {
        const led = color(lead)!;
        if (color(c) !== led) {
          voids[p.by]!.add(led); // didn't follow
          if (c.kind !== 'trump') {
            voids[p.by]!.add('T');
            trumpCap[p.by] = 0;
          } // nor trumped: no trump
        }
        if (c.kind === 'trump' && top && c.r < top) trumpCap[p.by] = Math.min(trumpCap[p.by]!, top); // didn't overtrump: none above
      }
      if (c.kind === 'trump') top = Math.max(top, c.r);
    }
  }
  if (me === t.taker) for (const c of t.ecart) if (c.r) out.add(c.id); // my own écart
  // my side: the taker and his partner; at 5, before the called card falls, guessed from the play
  const partner = t.partner ?? (t.called && hand.some(c => c.id === t.called!.id) ? me : null);
  const guess = partner ?? guessPartner(t, me);
  const taker = t.taker;
  const side = (x: string) => x === taker || x === guess;
  const us = (x: string) => (x === me ? true : side(me) === side(x));
  return { me, t, hand, out, voids, trumpCap, us };
}

/** At 5, before the called card falls: the player who most looks like the taker's partner (he fed the taker's tricks
 *  with points, led the called suit, kept clear of beating him), or nobody. */
function guessPartner(t: Tarot, me: string): string | null {
  if (t.seats.length !== 5 || !t.taker || !t.called) return null;
  const score: Record<string, number> = {};
  for (const trick of allTricks(t)) {
    if (trick.length < t.seats.length) continue;
    const w = winner(trick);
    for (const p of trick) {
      if (p.by === t.taker || p.by === me) continue;
      if (w === t.taker && pts(p.card) >= 2.5) score[p.by] = (score[p.by] ?? 0) + 2; // fed the taker
      if (w === p.by && trick.some(q => q.by === t.taker && pts(q.card) >= 2.5)) score[p.by] = (score[p.by] ?? 0) - 2; // took from him
      if (trick[0]!.by === p.by && p.card.kind === 'suit' && p.card.s === t.called.s)
        score[p.by] = (score[p.by] ?? 0) + 1;
    }
  }
  const best = Object.entries(score).sort((a, b) => b[1] - a[1])[0];
  return best && best[1] >= 2 ? best[0] : null;
}

/** The cards nobody has played and that I don't hold. */
export const unseen = (m: Memory) => {
  const mine = new Set(m.hand.map(c => c.id));
  return allCards().filter(c => !m.out.has(c.id) && !mine.has(c.id));
};
let DECK: TCard[] | null = null;
function allCards() {
  if (!DECK) {
    const suits = SUITS.flatMap(s =>
      Array.from({ length: 14 }, (_, i) => ({ id: `${s}${i + 1}`, kind: 'suit' as const, r: i + 1, s })),
    );
    DECK = [
      ...suits,
      ...Array.from({ length: 21 }, (_, i) => ({ id: `T${i + 1}`, kind: 'trump' as const, r: i + 1 })),
      { id: 'EX', kind: 'excuse' as const, r: 0 },
    ];
  }
  return DECK;
}

/** The players still to play in this trick, after me. */
export function after(t: Tarot, me: string) {
  const n = t.seats.length,
    i = t.seats.indexOf(me),
    left = n - t.trick.length - 1;
  return Array.from({ length: left }, (_, k) => t.seats[(i + 1 + k) % n]!);
}

/** Can a player still beat this trick (with what he may hold)? */
export function canBeat(m: Memory, x: string, trick: TPlay[]) {
  const lead = trick.find(p => p.card.kind !== 'excuse')?.card;
  if (!lead) return true;
  const w = trick.find(p => p.by === winner(trick))!.card,
    free = unseen(m);
  const trumps = free.filter(c => c.kind === 'trump' && c.r <= m.trumpCap[x]! && !m.voids[x]!.has('T'));
  if (w.kind === 'trump')
    return (
      trumps.some(c => c.r > w.r) &&
      (lead.kind === 'trump' || m.voids[x]!.has(color(lead)!) || !free.some(c => c.s === lead.s))
    );
  const led = color(lead)!;
  const higher = free.some(c => c.kind === 'suit' && c.s === lead.s && c.r > w.r) && !m.voids[x]!.has(led);
  const cut = trumps.length > 0 && (m.voids[x]!.has(led) || !free.some(c => c.s === lead.s));
  return higher || cut;
}

/** Is the trick sure for the side now winning it (nobody left to play can beat it)? */
export const sure = (m: Memory, trick: TPlay[]) =>
  after(m.t, m.me).every(x => m.us(x) === m.us(winner(trick)) || !canBeat(m, x, trick));
