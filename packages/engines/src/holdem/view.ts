// Hold'em view: the room's points of a place, and what a seat sees of the game.
import type { Suit } from '../deck.js';
import { active } from './seats.js';
import type { HCard, Holdem, HoldemView } from './types.js';

/** The room's points of a place: 10 × (seats − place). */
export const placePoints = (place: number, seats: number) => 10 * (seats - place);

/** What a seat sees: its own cards, the others' only once turned over (showdown, or nobody can bet any more). */
export function holdemView(g: Holdem, seat: string | null): HoldemView {
  const back = (cs: HCard[]) => cs.map((_, i) => ({ id: `x${i}`, r: 0, s: 'S' as Suit }));
  const open = (s: string) =>
    s === seat || (g.revealed && active(g, s)) || (g.street === 'showdown' && !!g.result?.shown.includes(s));
  return {
    ...g,
    deck: [],
    holes: Object.fromEntries(Object.entries(g.holes).map(([s, h]) => [s, open(s) ? h : back(h)])),
  };
}
