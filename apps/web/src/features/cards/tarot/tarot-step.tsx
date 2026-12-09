// The Tarot's step in the table's queue of views (useCardsQueue): the cards played fly to the middle, a trick taken
// goes to its winner, then what the deal announces, the table waiting — who takes, the poignées, a chelem, the called
// card turned over (news.ts).
import type { GameSteps } from '../game';
import { seatOf, trickPlays, trickTaken } from '../steps';
import { sameTarotDeal, tarotNews } from './news';
import { CallAnnounce, ChelemAnnounce, HandfulAnnounce, TakeAnnounce } from './TarotAnnounce';

export const TAROT_STEPS: GameSteps<'tarot'> = {
  initial: () => null,
  async step(q, el, prev, next, b) {
    await q.fly(el, prev, next, { sameDeal: sameTarotDeal, plays: trickPlays, taken: trickTaken });
    const a = prev.game === 'tarot' ? prev.tarot : null;
    if (!a || !sameTarotDeal(a, b)) return;
    const news = tarotNews(a, b),
      name = q.nameIn(next),
      seat = seatOf(prev, q.me);
    if (news.take) await q.hold(q.said(<TakeAnnounce name={name(news.take.seat)} bid={news.take.bid} />), 2000);
    for (const h of news.handfuls)
      await q.hold(q.said(<HandfulAnnounce name={name(h.seat)} level={h.level} cards={h.cards} />), 2400);
    if (news.chelem) await q.hold(q.said(<ChelemAnnounce name={name(news.chelem)} />), 2000);
    if (news.call) {
      const { taker, card } = news.call,
        mine = taker !== seat && !!b.hands[seat]?.some(x => x.id === card.id);
      await q.hold(q.said(<CallAnnounce name={name(taker)} card={card} mine={mine} />), 2800);
    }
  },
};
