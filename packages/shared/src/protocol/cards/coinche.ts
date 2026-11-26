// The Coinche: the deal as a seat sees it, its target scores, and the intents that play it.
import { z } from 'zod';
import type { PlayingCard } from './card.js';

/** A Coinche contract's trump: a suit, « SA » (sans atout) or « TA » (tout atout). */
export type CoincheTrump = 'S' | 'H' | 'D' | 'C' | 'SA' | 'TA';
/** The Coinche's deal as a seat sees it (engines' coincheView: the others' hands as backs). */
export interface CoincheView {
  seats: string[]; dealer: string; hands: Record<string, PlayingCard[]>; phase: 'bid' | 'play' | 'done';
  speeches: ({ by: string; kind: 'pass' | 'coinche' | 'surcoinche' } | { by: string; kind: 'bid'; value: number; suit: CoincheTrump })[];
  contract: { by: string; value: number; suit: CoincheTrump; mult: 1 | 2 | 4 } | null; passes: number; coincheBy: string | null; answer: string[]; turn: string | null;
  trick: { by: string; card: PlayingCard }[]; lastTrick: { by: string; card: PlayingCard }[]; lastWinner: string | null; tricks: Record<string, { by: string; card: PlayingCard }[][]>;
  winners: string[]; belote: { by: string | null; said: number }; scores: [number, number]; target: number; deal: number; startedAt: number;
  result: { attack: 0 | 1; contract: { by: string; value: number; suit: CoincheTrump; mult: 1 | 2 | 4 }; points: [number, number]; belote: 0 | 1 | null; made: boolean; score: [number, number]; capot: 0 | 1 | null } | null;
  history: { deal: number; contract: { by: string; value: number; suit: CoincheTrump; mult: 1 | 2 | 4 } | null; score: [number, number] }[];
  note: string; over: boolean; winner: 0 | 1 | null;
}
export const COINCHE_TARGETS = [1000, 1500, 2000] as const;

export const coincheIntents = {
  'coinche:say': z.object({ kind: z.enum(['pass', 'bid', 'coinche', 'surcoinche']), value: z.number().int().min(80).max(250).optional(), suit: z.enum(['S', 'H', 'D', 'C', 'SA', 'TA']).optional() }),
  'coinche:next': z.object({}),
  'coinche:target': z.object({ target: z.number().int().refine(n => (COINCHE_TARGETS as readonly number[]).includes(n)) }),
} as const;

export interface CoincheResults {
  'coinche:say': null;
  'coinche:next': null;
  'coinche:target': null;
}
