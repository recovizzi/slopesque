// What the Tarot announces between two views of the same deal (no DOM; tarot-step.tsx says it): who takes, the card
// called at 5, the poignées just shown, a chelem just announced.
import type { GameView } from '../game';

type T = GameView<'tarot'>;
export interface TarotNews {
  take: { seat: string; bid: NonNullable<T['bid']> } | null;
  call: { taker: string; card: NonNullable<T['called']> } | null;
  handfuls: { seat: string; level: 1 | 2 | 3; cards: T['chien'] }[];
  chelem: string | null;
}

/** The same deal (a new one: nothing to announce, nothing flies). */
export const sameTarotDeal = (a: T, b: T) => a.deal === b.deal && a.startedAt === b.startedAt;

/** What `b` announces that `a` didn't (the same deal). */
export function tarotNews(a: T, b: T): TarotNews {
  return {
    take: !a.taker && b.taker && b.bid ? { seat: b.taker, bid: b.bid } : null,
    call: !a.called && b.called && b.taker ? { taker: b.taker, card: b.called } : null,
    handfuls: Object.entries(b.handfuls ?? {})
      .filter(([seat]) => !a.handfuls?.[seat])
      .map(([seat, h]) => ({ seat, level: h.level, cards: h.cards })),
    chelem: !a.chelem && b.chelem ? b.chelem : null,
  };
}
