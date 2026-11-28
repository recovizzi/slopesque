// The Tarot's contracts as cards in the bidding (TarotBid.tsx), in words (no DOM): what taking one means — its
// multiplier, the points to make with my bouts, the chien — and where it stands: open, taken by me (DEAL), no longer
// available (CANCEL). The rules themselves (multipliers, points by bouts, the chien's fate): engines' Tarot.
import { Tarot as TA } from '@slopesque/engines';
import { plural, type ChipTone } from '../model';

type Bid = TA.Bid;
export type Contract = Exclude<Bid, 'pass'>;
const { BIDS, NEED } = TA;

/** The contracts, weakest first (as the engine orders the bids). */
export const CONTRACTS: Contract[] = ['prise', 'garde', 'sans', 'contre'];
const rank = (b: Bid) => (b === 'pass' ? -1 : CONTRACTS.indexOf(b));

/** A contract's chip on the table: a colour per step, darker as it rises (as the Coinche's values). */
export const CONTRACT_TONE: Record<Contract, ChipTone> = {
  prise: 'blanc',
  garde: 'rouge',
  sans: 'bleu',
  contre: 'noir',
};

/** The chien: in a word on a full card, in two or three on a half-card, in a line for the tooltip, in a few words for a
 *  screen reader. */
export const DOG_WORD: Record<TA.DogFate, string> = { taken: 'pris', counted: 'pour toi', defence: 'défense' };
export const DOG_LINE: Record<TA.DogFate, string> = {
  taken: 'chien pris',
  counted: 'chien pour toi',
  defence: 'chien à la défense',
};
export const DOG_TITLE: Record<TA.DogFate, string> = {
  taken: 'Le chien : montré à tous, tu le prends puis tu écartes',
  counted: 'Le chien : pas vu, il compte pour toi',
  defence: 'Le chien : pas vu, il va à la défense',
};
const DOG_SAY: Record<TA.DogFate, string> = {
  taken: 'tu prends le chien',
  counted: 'le chien compte pour toi sans être vu',
  defence: 'le chien va à la défense sans être vu',
};

/** What taking a contract means with my bouts: its multiplier, the points to make, the chien. */
export function terms(c: Contract, bouts: number) {
  const { name, mult, dog } = BIDS[c];
  return { name, mult, dog, need: NEED[Math.min(3, bouts)]!, bouts };
}

/** The highest bid so far and who said it. */
export interface Best {
  bid: Contract;
  /** Who said it: « Léa », « toi ». */
  by: string;
}

/** Where a contract stands: `dealt` I said it; `cancelled` no longer available (a bid as high or higher by another,
 *  or mine outbid); `open` I may say it now. */
export function contractState(c: Contract, o: { open: readonly Bid[]; said: Bid | null; best: Best | null }) {
  const dealt = o.said === c,
    cancelled = !!o.best && (rank(c) < rank(o.best.bid) || (c === o.best.bid && !dealt));
  return { dealt, cancelled, open: o.open.includes(c) && !cancelled };
}

/** A contract card's name for a screen reader: its state, then every detail (the card shows some on hover only).
 *  « Garde : multiplie par 2, 51 points avec 1 bout, tu prends le chien » */
export function contractLabel(
  c: Contract,
  bouts: number,
  s: { dealt: boolean; cancelled: boolean },
  best: Best | null,
) {
  const t = terms(c, bouts),
    over = best && `dépassée par la ${BIDS[best.bid].name} de ${best.by}`;
  const state =
    s.dealt && s.cancelled
      ? ` — prise par toi, ${over}`
      : s.dealt
        ? ' — prise par toi'
        : s.cancelled
          ? best?.bid === c
            ? ` — déjà prise par ${best.by}, plus disponible`
            : ` — ${over}, plus disponible`
          : '';
  return `${t.name}${state} : multiplie par ${t.mult}, ${t.need} points avec ${plural(bouts, 'bout')}, ${DOG_SAY[t.dog]}`;
}

/** The bidding as my contract cards see it: the contracts I may say now (none when it isn't my turn), mine, the best. */
export function bidding(t: TA.Tarot, me: string, name: (seat: string) => string) {
  const said = t.bids[me] ?? null,
    open = t.turn === me ? TA.bidsFor(t) : [];
  let best: Best | null = null;
  for (const [seat, b] of Object.entries(t.bids))
    if (b !== 'pass' && (!best || rank(b) > rank(best.bid))) best = { bid: b, by: seat === me ? 'toi' : name(seat) };
  return { said, open, best };
}
