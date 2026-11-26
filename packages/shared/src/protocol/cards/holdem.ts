// The Texas Hold'em: the game as a seat sees it, its rules, and the intents that play it.
import { z } from 'zod';
import type { PlayingCard } from './card.js';

/** The Hold'em's game as a seat sees it (engines' holdemView: the others' cards as backs until turned over). */
export interface HoldemView {
  seats: string[]; settings: HoldemRules; stacks: Record<string, number>; out: string[]; places: Record<string, number>; over: boolean;
  hand: number; level: number; sb: number; bb: number; levelUp: boolean; button: string | null; sbSeat: string | null; bbSeat: string | null;
  holes: Record<string, PlayingCard[]>; board: PlayingCard[]; street: 'preflop' | 'flop' | 'turn' | 'river' | 'showdown';
  inHand: string[]; folded: string[]; bets: Record<string, number>; paid: Record<string, number>; current: number; minRaise: number;
  acted: string[]; faced: Record<string, number>; aggressor: string | null; turn: string | null;
  last: Record<string, { act: HoldemAct; amount: number }>; log: { by: string; street: string; act: HoldemAct; amount: number }[];
  revealed: boolean; startStacks: Record<string, number>; startedAt: number;
  result: { awards: { amount: number; winners: string[]; hand: string; side: number }[]; uncontested: boolean; shown: string[];
    best: Record<string, { cat: number; name: string; five: string[] }>; won: Record<string, number>; out: string[] } | null;
}
export type HoldemAct = 'fold' | 'check' | 'call' | 'bet' | 'raise' | 'allin' | 'sb' | 'bb';
/** The Hold'em's game: the starting chips, the blinds up every N hands (0: never). */
export interface HoldemRules { stack: number; every: number }
export const HOLDEM_STACKS = [500, 1000, 2000, 5000] as const;
export const HOLDEM_EVERY = [5, 10, 20, 0] as const;

export const holdemIntents = {
  'holdem:act': z.object({ act: z.enum(['fold', 'check', 'call', 'raise', 'allin']), to: z.number().int().min(1).max(100_000_000).optional() }),
  'holdem:rules': z.object({ stack: z.number().int().refine(n => (HOLDEM_STACKS as readonly number[]).includes(n)).optional(), every: z.number().int().refine(n => (HOLDEM_EVERY as readonly number[]).includes(n)).optional() }),
  'holdem:end': z.object({}),
} as const;

export interface HoldemResults {
  'holdem:act': null;
  'holdem:rules': null;
  'holdem:end': null;
}
