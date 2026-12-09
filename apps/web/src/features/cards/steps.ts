// What happened between two views of the table, for the queue's common flights (no DOM: the flights themselves are
// cards-anim.ts): the cards just played, a trick just taken; my seat in a view.
import type { CardGameKey, CardsView } from '@slopesque/shared';
import type { CardFlights, GameView, Play } from './game';

/** Game `k`'s round in a view (null: none). */
export function roundOf<K extends CardGameKey>(c: CardsView, k: K): GameView<K> | null {
  const rounds: { [G in CardGameKey]: GameView<G> | null } = c;
  return rounds[k];
}

/** My seat in a view ('' : watching). */
export const seatOf = (v: CardsView, me: string) => v.seats.find(x => x.player === me)?.id ?? '';

/** The plays new in `b` since `a`, in their order (a different deal: none — nothing flies). */
export function newPlays<K extends CardGameKey>(a: GameView<K>, b: GameView<K>, f: CardFlights<K>): Play[] {
  if (!f.sameDeal(a, b)) return [];
  const seen = new Set(f.plays(a).flatMap(p => p.cards.map(c => c.id)));
  return f.plays(b).filter(p => p.cards.some(c => !seen.has(c.id)));
}

/** A game of tricks' plays (one card each): the trick taken last, then the current one. */
export const trickPlays = (g: { lastTrick: TrickCard[]; trick: TrickCard[] }): Play[] =>
  [...g.lastTrick, ...g.trick].map(p => ({ by: p.by, cards: [p.card] }));
type TrickCard = { by: string; card: { id: string } };

/** A game of tricks: the trick just taken in `b` (the table empty, a last trick that `a` didn't have), its winner's
 *  seat; null: none. */
export function trickTaken(
  a: { lastTrick: TrickCard[] },
  b: { trick: unknown[]; lastTrick: TrickCard[]; lastWinner: string | null },
) {
  const closed = !b.trick.length && b.lastTrick.length > 0 && b.lastTrick[0]!.card.id !== a.lastTrick[0]?.card.id;
  return closed ? b.lastWinner : null;
}
