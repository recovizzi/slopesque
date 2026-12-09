// La Coinche's step in the table's queue of views (useCardsQueue): the cards played fly to the middle, a trick taken
// goes to its winner's pile, then what the deal announces, the table waiting — a coinche, a surcoinche, the bidding's
// end, a belote, the deal's end —, and its count in the foreground once its last trick is gathered.
import type { CardsView } from '@slopesque/shared';
import { wait } from '../cards-anim';
import type { GameSteps, QueueTools } from '../game';
import { trickPlays, trickTaken } from '../steps';
import { BeloteAnnounce, CoincheAnnounce, ContractAnnounce, DealAnnounce } from './CoincheAnnounce';

declare module '../game' {
  interface CardGameQueues {
    /** The deal whose count is in the foreground (after its last trick), or null. */
    coinche: number | null;
  }
}

type G = NonNullable<CardsView['coinche']>;
const sameDeal = (a: G, b: G) => a.deal === b.deal && a.startedAt === b.startedAt;

/** What changed between two views of the same deal, said in turn. */
async function said(q: QueueTools<'coinche'>, prev: CardsView, next: CardsView) {
  const a = prev.coinche,
    b = next.coinche;
  if (!a || !b || !sameDeal(a, b)) return;
  const name = q.nameIn(next);
  if (!a.coincheBy && b.coincheBy) await q.hold(q.said(<CoincheAnnounce name={name(b.coincheBy)} sur={false} />), 1800);
  if (a.contract?.mult !== 4 && b.contract?.mult === 4)
    await q.hold(q.said(<CoincheAnnounce name={name(b.speeches.at(-1)!.by)} sur />), 1800);
  if (a.phase === 'bid' && b.phase === 'play' && b.contract)
    await q.hold(q.said(<ContractAnnounce name={name(b.contract.by)} k={b.contract} />), 2200);
  if (b.belote.said > a.belote.said && b.belote.by)
    await q.hold(q.said(<BeloteAnnounce name={name(b.belote.by)} said={b.belote.said} />), 1400);
  if (!a.result && b.result) {
    await wait(500);
    await q.hold(q.said(<DealAnnounce made={b.result.made} k={b.result.contract} />), 1800);
  }
}

export const COINCHE_STEPS: GameSteps<'coinche'> = {
  initial: c => (c.coinche?.result ? c.coinche.deal : null),
  async step(q, el, prev, next, b) {
    await q.fly(el, prev, next, { sameDeal, plays: trickPlays, taken: trickTaken });
    await said(q, prev, next);
    if (b.result) q.update(() => b.deal); // its last trick gathered: the count in the foreground
  },
  behind(q, _was, v) {
    const g = v.coinche;
    if (g?.result) q.update(() => g.deal);
  },
};
