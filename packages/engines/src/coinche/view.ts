import type { Suit } from '../deck.js';
import type { Coinche } from './types.js';

/** What a seat sees: its own hand, the others' as backs. */
export function coincheView(c: Coinche, seat: string | null): Coinche {
  return {
    ...c,
    hands: Object.fromEntries(
      Object.entries(c.hands).map(([s, h]) => [
        s,
        s === seat || c.phase === 'done' ? h : h.map((_, i) => ({ id: `x${i}`, r: 0, s: 'S' as Suit })),
      ]),
    ),
  };
}
