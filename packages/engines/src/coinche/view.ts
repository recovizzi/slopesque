// Coinche view: what a seat sees of the deal (its own hand, the others' as backs).
import { backs } from '../deck.js';
import type { Coinche } from './types.js';

/** What a seat sees: its own hand, the others' as backs. */
export function coincheView(c: Coinche, seat: string | null): Coinche {
  return {
    ...c,
    hands: Object.fromEntries(
      Object.entries(c.hands).map(([s, h]) => [s, s === seat || c.phase === 'done' ? h : backs(h.length)]),
    ),
  };
}
