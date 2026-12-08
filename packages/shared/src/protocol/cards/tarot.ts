// The Tarot: the deal as a seat sees it, and the intents that play it.
import type { Tarot } from '@slopesque/engines';
import { z } from 'zod';
import { same } from '../common.js';
import type { CardGameEntry, DealMode } from './card.js';

/** The Tarot's deal as a seat sees it (engines' tarotView: the others' hands as backs, the partner once revealed). */
export type TarotDealView = ReturnType<typeof Tarot.tarotView>;

/** The Tarot at the common table: its name, its numbers of seats, its ranking's name. */
export const TAROT_GAME = {
  key: 'tarot',
  name: 'Tarot',
  players: [4, 5],
  score: 'du Tarot',
  direction: 'right', // FFT
} as const satisfies CardGameEntry;
declare module './table.js' {
  interface CardGameViews {
    tarot: TarotDealView;
  }
  /** The Tarot's way of dealing (cards:set-deal-mode), from the next deal. */
  interface CardTableSettings {
    dealMode: DealMode;
  }
  /** The Tarot's option, sent with the table whatever the game (the host's settings show it). */
  interface CardsTableView {
    tricksVisible: boolean; // the won tricks can be looked at
  }
}

export const tarotIntents = {
  'tarot:bid': z.object({ bid: z.enum(['pass', 'prise', 'garde', 'sans', 'contre']) }),
  'tarot:call': z.object({ card: z.string().max(4) }),
  'tarot:discard': z.object({ cards: z.array(z.string().max(4)).max(6) }),
  'tarot:set-tricks-visible': z.object({ visible: z.boolean() }),
  'tarot:announce-handful': z.object({ level: z.union([z.literal(1), z.literal(2), z.literal(3)]) }),
  'tarot:announce-chelem': z.object({}),
} as const;
same<z.infer<(typeof tarotIntents)['tarot:bid']>['bid'], Tarot.Bid>(true); // the engines' bids

export interface TarotResults {
  'tarot:bid': null;
  'tarot:call': null;
  'tarot:discard': null;
  'tarot:set-tricks-visible': null;
  'tarot:announce-handful': null;
  'tarot:announce-chelem': null;
}
