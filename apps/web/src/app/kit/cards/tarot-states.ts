// The ?kit page's Tarot tables (cards/TarotBid.tsx, cards/TarotPhases.tsx): fixed hands and fixed bids, no deal —
// the same pixels at every run. `me` is my seat; the other seats hold no card (only mine is drawn).
import { Tarot as TA } from '@slopesque/engines';
import type { TableActions } from '../../../features/cards/model';

type Tarot = TA.Tarot;
const DECK = new Map(TA.deck().map(c => [c.id, c]));
const cards = (ids: string) => TA.sortHand(ids.split(' ').map(id => ({ ...DECK.get(id)! })));

/** At 4: 18 cards, 5 trumps, 1 bout (the Petit): 51 points to make. */
export const HAND_4 = 'S3 S7 S10 S13 H1 H5 H14 D2 D9 D12 C4 C8 C11 T1 T6 T8 T13 T17';
/** At 5: 15 cards, 5 trumps and the Excuse, 3 bouts: 36 points to make. */
export const HAND_5 = 'S7 S10 S13 H1 H14 D2 D9 C4 C11 T1 T8 T13 T17 T21 EX';
/** At 4, my hand with the chien taken (24 cards): the six of the chien glow. */
export const CHIEN_4 = 'S1 H12 D14 C6 T3 T19';

export interface TarotState {
  seats: number;
  hand: string;
  /** The seats' bids before mine (the first seats). */
  before?: TA.Bid[];
  /** Whose turn: mine by default; `other`: the seat after those of `before`, before mine. */
  turn?: 'me' | 'other';
  phase?: Tarot['phase'];
  /** I took, with this contract. */
  took?: Exclude<TA.Bid, 'pass'>;
  chien?: string;
}

export const ME = 'me';

/** A table in a fixed state: the seats before mine spoke (`before`), then my turn (or theirs). */
export function tarotAt(s: TarotState): Tarot {
  const before = s.before ?? [],
    ahead = before.length + (s.turn === 'other' ? 1 : 0), // the seats before mine: they spoke, then one speaks now
    others = Array.from({ length: s.seats - 1 }, (_, k) => `p${k + 1}`),
    seats = [...others.slice(0, ahead), ME, ...others.slice(ahead)];
  const t = TA.deal(seats, null);
  for (const id of seats) t.hands[id] = [];
  t.hands[ME] = cards(s.hand + (s.chien ? ` ${s.chien}` : ''));
  t.chien = s.chien ? cards(s.chien) : [];
  t.bids = Object.fromEntries(before.map((b, k) => [seats[k], b]));
  t.turn = s.turn === 'other' ? seats[before.length]! : ME;
  t.startedAt = 0;
  if (s.took) {
    t.phase = s.phase ?? 'play';
    t.taker = ME;
    t.bid = s.took;
    t.turn = ME;
    t.bids = Object.fromEntries(seats.map(id => [id, id === ME ? s.took! : 'pass']));
  }
  return t;
}

/** At 5, my hand with the chien taken (18 cards). */
export const CHIEN_5 = 'S1 D12 C6';
/** At 4, ten trumps: a simple poignée to show before my first card. */
export const HAND_POIGNEE = 'S3 S7 H1 H5 D2 D9 C4 C11 T1 T2 T4 T6 T8 T11 T13 T15 T17 T20';
/** At 4, thirteen trumps and the Excuse: a simple or a double poignée. */
export const HAND_POIGNEE_2 = 'S3 H5 D9 C4 T1 T2 T3 T5 T6 T8 T10 T11 T13 T14 T16 T18 T21 EX';
/** At 5, seven trumps and the Excuse: a simple poignée of 8, the Excuse in it. */
export const HAND_POIGNEE_5 = 'S3 S7 H5 D2 D9 C4 C11 T2 T4 T7 T9 T12 T15 T18 EX';

/** The two widths of a stage: the panel's usual one, its narrowest. */
export const KIT_WIDTHS = [
  { id: 'usual', name: 'largeur habituelle (scène ≈ 486 px)', w: 486 },
  { id: 'narrow', name: 'la plus étroite (panneau 360 px, scène ≈ 336 px)', w: 336 },
];
const none = () => undefined;
/** Nothing is sent: a static table. */
export const KIT_ACT: TableActions = { send: none, join: none, leave: none, deal: none, kick: none, rules: none };
/** The other seats' names (mine: « Toi »). */
const NAMES: Record<string, string> = { p1: 'Léa', p2: 'Malo', p3: 'Zoé', p4: 'Noé' };
export const kitName = (seat: string) => NAMES[seat] ?? 'Toi';
