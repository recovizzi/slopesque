// Hold'em types: cards, moves, settings, the results of a hand and the game state.
import type { Suit } from '../tdc.js';

/** A card: r 2 … 14 (11 Valet, 12 Dame, 13 Roi, 14 As). */
export interface HCard { id: string; r: number; s: Suit }
export type Street = 'preflop' | 'flop' | 'turn' | 'river' | 'showdown';
export type Act = 'fold' | 'check' | 'call' | 'bet' | 'raise' | 'allin' | 'sb' | 'bb';
export interface Move { act: 'fold' | 'check' | 'call' | 'raise' | 'allin'; to?: number }
export interface Settings { stack: number; every: number }   // starting chips; blinds up every N hands (0: never)

export interface Award { amount: number; winners: string[]; hand: string; side: number }   // side 0: the main pot
export interface HandResult {
  awards: Award[];                                       // each pot and who took it
  uncontested: boolean;                                  // the others folded: won without showing
  shown: string[];                                       // the hands turned over
  best: Record<string, { cat: number; name: string; five: string[] }>;   // each shown hand: its best 5 cards
  won: Record<string, number>;                           // what each seat took from the pots
  out: string[];                                         // eliminated in this hand
}
export interface LogLine { by: string; street: Street; act: Act; amount: number }
export interface Holdem {
  seats: string[];                       // table order (the eliminated ones stay, in `out`)
  settings: Settings;
  stacks: Record<string, number>;        // the chips in front of each seat (not yet in the pot)
  out: string[];                         // eliminated, in order (the first is the last place)
  places: Record<string, number>;        // final places (1: the winner)
  over: boolean;                         // the game has ended
  hand: number;                          // hands dealt so far
  level: number; sb: number; bb: number;
  levelUp: boolean;                      // this hand starts a new level of blinds
  button: string | null; sbSeat: string | null; bbSeat: string | null;
  deck: HCard[];                         // what is left (never in a view)
  holes: Record<string, HCard[]>;
  board: HCard[];
  street: Street;
  inHand: string[];                      // the seats dealt in this hand
  folded: string[];
  bets: Record<string, number>;          // put in on this street
  paid: Record<string, number>;          // put in during the hand (bets included)
  current: number;                       // the bet to match on this street
  minRaise: number;                      // the smallest raise allowed (the last full bet or raise)
  acted: string[];                       // who has acted on this street
  faced: Record<string, number>;         // the bet each one matched when he last acted (a full raise since reopens)
  aggressor: string | null;              // the last one to bet or raise on the last street (shows first)
  turn: string | null;
  last: Record<string, { act: Act; amount: number }>;   // each seat's last action, shown on its place
  log: LogLine[];                        // the hand's actions (the robots read the betting)
  revealed: boolean;                     // nobody can bet any more: the hands are turned over, the board runs out
  startStacks: Record<string, number>;
  result: HandResult | null;
  startedAt: number;
}
/** The game as a seat sees it (holdemView): the same, with the deck always empty (never sent). */
export interface HoldemView extends Holdem { deck: [] }
