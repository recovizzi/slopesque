// The Tarot: the deal as a seat sees it, and the intents that play it.
import type { Tarot } from '@slopesque/engines';
import { z } from 'zod';
import type { CardGameEntry, DealMode } from './table.js';

export type TarotCardView = Tarot.TCard;
/** The Tarot's deal as a seat sees it (engines' tarotView: the others' hands as backs, the partner once revealed). */
export type TarotDealView = ReturnType<typeof Tarot.tarotView>;

/** The Tarot at the common table: its name, its numbers of seats, its ranking's name. */
export const TAROT_GAME = {
  key: 'tarot',
  name: 'Tarot',
  players: [4, 5],
  score: 'du Tarot',
} as const satisfies CardGameEntry;
declare module './table.js' {
  interface CardGameViews {
    tarot: TarotDealView;
  }
  /** The Tarot's way of dealing (cards:deal-mode), from the next deal. */
  interface CardTableSettings {
    dealMode?: DealMode;
  }
  /** The Tarot's options, sent with the table whatever the game (the host's settings show them). */
  interface CardsTableView {
    showTricks: boolean; // the won tricks can be looked at
    /** The room's pictures of the trumps (« 0 » the Excuse … « 21 »), their address. */
    art: Record<string, string>;
  }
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

export interface TarotResults {
  'tarot:bid': null;
  'tarot:call': null;
  'tarot:discard': null;
  'tarot:tricks': null;
  'tarot:handful': null;
  'tarot:chelem': null;
  'tarot:art': null;
  'tarot:art-reset': null;
}
