// The Tarot: the deal as a seat sees it, and the intents that play it.
import { z } from 'zod';

export interface TarotCardView { id: string; kind: 'suit' | 'trump' | 'excuse'; r: number; s?: 'S' | 'H' | 'D' | 'C' }
/** The Tarot's deal as a seat sees it (engines' tarotView: the others' hands as backs, the partner once revealed). */
export interface TarotDealView {
  seats: string[]; hands: Record<string, TarotCardView[]>; chien: TarotCardView[]; phase: 'bid' | 'call' | 'dog' | 'play' | 'done';
  called: TarotCardView | null; partner: string | null; revealed: boolean; bids: Record<string, string>; turn: string | null; taker: string | null;
  bid: string | null; ecart: TarotCardView[]; trick: { by: string; card: TarotCardView }[]; lastTrick: { by: string; card: TarotCardView }[];
  won: Record<string, TarotCardView[]>; tricks: Record<string, { by: string; card: TarotCardView }[][]>; lastWinner: string | null; deal: number; startedAt: number;
  result: { taker: string; partner: string | null; bid: string; bouts: number; need: number; made: number; won: boolean; score: number; marks: Record<string, number>; petit: 'taker' | 'defense' | null; handfuls: number; chelem: number } | null; note: string;
  shownChien: TarotCardView[]; chelem: string | null; handfuls: Record<string, { level: 1 | 2 | 3; cards: TarotCardView[] }>; started: string[]; winners: string[];
}

export const tarotIntents = {
  'tarot:bid': z.object({ bid: z.enum(['pass', 'prise', 'garde', 'sans', 'contre']) }),
  'tarot:call': z.object({ card: z.string().max(4) }),
  'tarot:discard': z.object({ cards: z.array(z.string().max(4)).max(6) }),
  'tarot:tricks': z.object({ show: z.boolean() }),
  'tarot:handful': z.object({ level: z.union([z.literal(1), z.literal(2), z.literal(3)]) }),
  'tarot:chelem': z.object({}),
  'tarot:art': z.object({ card: z.number().int().min(0).max(21), mediaId: z.string().uuid().nullable() }),
  'tarot:art-reset': z.object({}),
} as const;

export interface tarotResults {
  'tarot:bid': null;
  'tarot:call': null;
  'tarot:discard': null;
  'tarot:tricks': null;
  'tarot:handful': null;
  'tarot:chelem': null;
  'tarot:art': null;
  'tarot:art-reset': null;
}
