// The Trou du cul: the round as a seat sees it. (Its intents are the common table's: cards:deal, cards:play, cards:pass.)
import type { Tdc } from '@slopesque/engines';
import type { CardGameEntry } from './table.js';

/** The Trou du cul's round as a seat sees it (engines' tdcView: the others' hands as backs, hidden cards with r = 0). */
export type TdcRoundView = ReturnType<typeof Tdc.tdcView>;

/** The Trou du cul at the common table: its name, its numbers of seats, its ranking's name. */
export const TDC_GAME = {
  key: 'tdc',
  name: 'Trou du cul',
  players: [3, 4, 5, 6, 7, 8],
  score: 'du Trou du cul',
  direction: 'left', // Président: pagat, Wikipédia
} as const satisfies CardGameEntry;
declare module './table.js' {
  interface CardGameViews {
    tdc: TdcRoundView;
  }
}
