// La Coinche's announcements between two views of the same deal (useCardsQueue, after the cards' flights): a coinche,
// a surcoinche, the bidding's end, a belote, the deal's end.
import type { CardsView } from '@slopesque/shared';
import { wait } from '../cards-anim';
import type { QueueTools } from '../queue';
import { BeloteAnnounce, CoincheAnnounce, ContractAnnounce, DealAnnounce } from './CoincheAnnounce';

export async function coincheSaid(q: QueueTools, prev: CardsView, next: CardsView) {
  const a = prev.coinche,
    b = next.coinche;
  if (!a || !b || a.deal !== b.deal || a.startedAt !== b.startedAt) return;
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
