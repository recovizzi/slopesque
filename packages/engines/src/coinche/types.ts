import type { DealMode, Suit } from '../tdc.js';
export type { DealMode };


/** A card: r 7 … 14 (11 Valet, 12 Dame, 13 Roi, 14 As). */
export interface CCard { id: string; r: number; s: Suit }
export interface CPlay { by: string; card: CCard }
/** A contract's trump: a suit, « SA » (sans atout: no trump) or « TA » (tout atout: every suit a trump). */
export type Trump = Suit | 'SA' | 'TA';
export type Speech = { by: string; kind: 'pass' } | { by: string; kind: 'bid'; value: number; suit: Trump } | { by: string; kind: 'coinche' } | { by: string; kind: 'surcoinche' };
export type Say = { kind: 'pass' } | { kind: 'bid'; value: number; suit: Trump } | { kind: 'coinche' } | { kind: 'surcoinche' };
export interface Contract { by: string; value: number; suit: Trump; mult: 1 | 2 | 4 }
export const CAPOT = 250;
export const VALUES = [80, 90, 100, 110, 120, 130, 140, 150, 160, CAPOT];
export const TARGETS = [1000, 1500, 2000] as const;   // a game's target scores (the protocol's COINCHE_TARGETS)
export const SUITS: Suit[] = ['S', 'H', 'D', 'C'];
export const SUIT_NAME: Record<Suit, string> = { S: 'pique', H: 'cœur', D: 'carreau', C: 'trèfle' };
export const SUIT_SIGN: Record<Suit, string> = { S: '♠', H: '♥', D: '♦', C: '♣' };
export const TRUMPS: Trump[] = ['S', 'H', 'D', 'C', 'SA', 'TA'];
export const TRUMP_NAME: Record<Trump, string> = { ...SUIT_NAME, SA: 'sans atout', TA: 'tout atout' };
export const isSuit = (t: Trump | null): t is Suit => !!t && t !== 'SA' && t !== 'TA';
/** A card is a trump: of the trump suit, or any card at « tout atout » (none at « sans atout »). */
export const isTrump = (c: CCard, t: Trump) => t === 'TA' || c.s === t;

export interface DealResult {
  attack: 0 | 1;                         // the bidders' team
  contract: Contract;
  points: [number, number];              // the cards' points (and the last trick) of each team: 162, or 250 for all the tricks
  belote: 0 | 1 | null;                  // the team that had belote-rebelote
  made: boolean;
  score: [number, number];               // what each team scores for this deal
  capot: 0 | 1 | null;                   // the team that took all the tricks
}
export interface Coinche {
  seats: string[];                       // 4, in table order; teams: 0 & 2, 1 & 3
  dealer: string;
  hands: Record<string, CCard[]>;
  phase: 'bid' | 'play' | 'done';
  speeches: Speech[];                    // the bidding of this deal, in order
  contract: Contract | null;             // the highest bid so far, then the deal's contract
  passes: number;                        // passes in a row since the last bid
  coincheBy: string | null;
  answer: string[];                      // after a coinche: the bidders who may still surcoinche, in turn
  turn: string | null;
  trick: CPlay[];
  lastTrick: CPlay[];
  lastWinner: string | null;
  tricks: Record<string, CPlay[][]>;     // each seat's won tricks
  winners: string[];                     // who took each trick
  belote: { by: string | null; said: number };   // the holder of the trump King and Queen; « Belote » (1), « Rebelote » (2)
  scores: [number, number];              // the game's scores (team 0, team 1)
  target: number;
  deal: number;
  startedAt: number;
  result: DealResult | null;
  history: { deal: number; contract: Contract | null; score: [number, number] }[];   // the score sheet
  note: string;                          // « Tout le monde a passé : nouvelle donne. »
  over: boolean;
  winner: 0 | 1 | null;                  // the team that won the game
}
