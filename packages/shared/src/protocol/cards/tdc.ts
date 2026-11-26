// The Trou du cul: the round as a seat sees it. (Its intents are the common table's: cards:deal, cards:play, cards:pass.)
import type { PlayingCard } from './card.js';

/** The Trou du cul's round as a seat sees it (the others' hands as backs: hidden cards with r = 0). */
export interface TdcRoundView {
  seats: string[]; hands: Record<string, PlayingCard[]>; trick: { by: string; cards: PlayingCard[] }[]; lastTrick: { by: string; cards: PlayingCard[] }[];
  turn: string | null; passed: string[]; out: string[]; roles: Record<string, 'president' | 'vice' | 'neutre' | 'vtdc' | 'tdc'>; round: number; startedAt: number; exchanges: string[];
}
