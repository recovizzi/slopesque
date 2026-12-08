// The Hold'em's flights (openspec: card-games, Texas Hold'em, Jetons et animations): the server sends each step at
// once; the table shows it piece by piece — the cards dealt from the deck to each player, the board's cards from the
// deck to the felt (then turned over), a bet's chips from the player to the felt under him, the round's bets to the
// pot, the pot to the winners once everyone could read the hands. The pieces on their way stay hidden at their place
// (useCardsQueue keeps the selectors) until they land. The server waits as long before the robots go on (×
// ROBOT_DELAY_MS / 900: the tests go fast). Imperative (outside the table's React tree): a flying piece is drawn by
// React in its own small root (the same chips, the same back as on the table), no HTML written.
import type { ReactElement } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import type { CardsView } from '@slopesque/shared';
import { centre, EASE, launch, painted, wait } from '../cards-anim';
import { betAt, betChips, boardCard, DECK, holeAt, POT, POT_CHIPS, seatAt } from '../dom';
import { CardBack } from '../faces';
import { Chips } from './Chips';

type View = NonNullable<CardsView['holdem']>;
/** The durations (ms), the server's pauses are made of the same. */
export const T = { chips: 380, gather: 450, card: 380, cardGap: 260, deal: 90, turn: 450, read: 2800, pay: 650 };

/** An amount in chips, for a flight. */
const chips = (amount: number) => <Chips amount={amount} />;

/** A piece flies over the table (under its results: `launch`) from a place to another (cards at the target's size,
 *  chips at theirs). */
function fly(
  box: HTMLElement,
  piece: ReactElement,
  from: DOMRect,
  to: DOMRect,
  o: { ms?: number; delay?: number; cls?: string; sized?: boolean } = {},
): Promise<void> {
  const f = document.createElement('div'),
    root = createRoot(f);
  f.className = `card-fly hd-fly ${o.cls ?? ''}`;
  flushSync(() => root.render(piece));
  f.style.visibility = 'hidden';
  if (o.sized) Object.assign(f.style, { width: `${to.width}px`, height: `${to.height}px` });
  launch(box, f, 0, 0); // in the table, to read its size
  const r = f.getBoundingClientRect(),
    a = centre(from),
    b = centre(to);
  launch(box, f, a.x - r.width / 2, a.y - r.height / 2);
  f.style.visibility = '';
  return f
    .animate([{ transform: 'translate(0, 0)' }, { transform: `translate(${b.x - a.x}px, ${b.y - a.y}px)` }], {
      duration: o.ms ?? T.chips,
      delay: o.delay ?? 0,
      easing: EASE.fly,
      fill: 'both',
    })
    .finished.catch(() => undefined)
    .then(() => {
      root.unmount();
      f.remove();
    });
}

/** Where things are on the table drawn now (read before the next view is drawn). */
function places(box: HTMLElement, v: View) {
  const r = (sel: string) => box.querySelector(sel)?.getBoundingClientRect() ?? null;
  return {
    seat: Object.fromEntries(v.seats.map(s => [s, r(seatAt(s))])),
    bet: Object.fromEntries(v.seats.map(s => [s, r(betChips(s)) ?? r(betAt(s))])),
    pot: r(POT),
  };
}

interface Plan {
  hide: string[]; // what stays hidden until its flight lands
  run: (show: (sel: string) => void) => Promise<void>;
}

interface PlanOptions {
  /** The view drawn now (null: none yet), the next one. */
  a: View | null;
  b: View;
  /** My seat ('' : watching). */
  me: string;
  /** The pot paid: the banks shown with it. */
  payDone: () => void;
  /** The hand's end: the winning hands shown (the reading time). */
  reveal: () => Promise<void>;
}

/** What flies in the table `box` between two views of the same game (nothing when it changed). The hand's end:
 *  `reveal`, then the pot goes to the winners, then `payDone`. */
export function plan(box: HTMLElement, { a, b, me, payDone, reveal }: PlanOptions): Plan | null {
  if (!a || a.startedAt !== b.startedAt) return null;
  const was = places(box, a),
    hide: string[] = [],
    steps: ((show: (sel: string) => void) => Promise<void>)[] = [];
  const sameHand = a.hand === b.hand;
  const at = (sel: string) => box.querySelector(sel)?.getBoundingClientRect() ?? null;

  if (sameHand) {
    const streetEnd = b.street !== a.street;
    // a bet on this round: its chips from the player to the felt under him
    const added = streetEnd ? [] : b.seats.filter(s => (b.bets[s] ?? 0) > (a.bets[s] ?? 0));
    for (const s of added) hide.push(betChips(s));
    if (added.length)
      steps.push(async show => {
        await Promise.all(
          added.map(s => {
            const from = was.seat[s],
              to = at(betChips(s));
            if (!from || !to) {
              show(betChips(s));
              return;
            }
            return fly(box, chips((b.bets[s] ?? 0) - (a.bets[s] ?? 0)), from, to).then(() => show(betChips(s)));
          }),
        );
      });
    // the round's end: the bets on the felt (and the last call, from its player) slide to the pot
    if (streetEnd) {
      hide.push(POT_CHIPS);
      steps.push(async show => {
        const pot = at(POT);
        if (pot)
          await Promise.all(
            b.seats.flatMap(s => {
              const old = a.bets[s] ?? 0,
                more = (b.paid[s] ?? 0) - (a.paid[s] ?? 0),
                out = [];
              if (old && was.bet[s]) out.push(fly(box, chips(old), was.bet[s]!, pot, { ms: T.gather }));
              if (more > 0 && was.seat[s]) out.push(fly(box, chips(more), was.seat[s]!, pot, { ms: T.gather }));
              return out;
            }),
          );
        show(POT_CHIPS);
      });
    }
    // the board's new cards: from the deck to the felt, then turned over
    const fresh = b.board.filter(c => !a.board.some(x => x.id === c.id));
    for (const c of fresh) hide.push(boardCard(c.id));
    if (fresh.length)
      steps.push(async show => {
        const deck = at(DECK);
        await Promise.all(
          fresh.map((c, i) => {
            const sel = boardCard(c.id),
              to = at(sel);
            if (!deck || !to) {
              show(sel);
              return;
            }
            return fly(box, <CardBack />, deck, to, { ms: T.card, delay: i * T.cardGap, sized: true }).then(() => {
              show(sel);
              box.querySelector(sel)?.classList.add('is-turned');
            });
          }),
        );
        await wait(T.turn);
      });
    // the showdown (or the others folded): time to read, then the pot to its winners
    if (b.street === 'showdown' && b.result && a.street !== 'showdown') {
      const r = b.result;
      steps.push(async () => {
        await reveal();
        const pot = at(POT);
        if (pot)
          await Promise.all(
            r.awards.flatMap(aw =>
              aw.winners.map(w => {
                const to = at(seatAt(w));
                return to
                  ? fly(box, chips(r.won[w] ?? aw.amount / aw.winners.length), pot, to, { ms: T.pay })
                  : undefined;
              }),
            ),
          );
        payDone();
      });
    }
  } else {
    // a new hand: two cards to each player from the deck, one at a time from the left of the button; then the blinds
    const order = b.seats.filter(s => b.inHand.includes(s)),
      i0 = order.indexOf(b.button ?? '') + 1;
    const deal = [...order.slice(i0), ...order.slice(0, i0)];
    for (const s of deal) hide.push(holeAt(s, 0), holeAt(s, 1));
    const blinds = [b.sbSeat, b.bbSeat].filter((s): s is string => !!s && (b.bets[s] ?? 0) > 0);
    for (const s of blinds) hide.push(betChips(s));
    steps.push(async show => {
      const deck = at(DECK);
      const flights = [0, 1].flatMap(k =>
        deal.map((s, i) => {
          const sel = holeAt(s, k),
            to = at(sel);
          if (!deck || !to) {
            show(sel);
            return undefined;
          }
          return fly(box, <CardBack />, deck, to, {
            ms: T.card,
            delay: (k * deal.length + i) * T.deal,
            sized: true,
          }).then(() => {
            show(sel);
            if (s === me) box.querySelector(sel)?.classList.add('is-turned');
          });
        }),
      );
      await Promise.all(flights);
      await Promise.all(
        blinds.map(s => {
          const from = at(seatAt(s)),
            to = at(betChips(s));
          if (!from || !to) {
            show(betChips(s));
            return;
          }
          return fly(box, chips(b.bets[s] ?? 0), from, to).then(() => show(betChips(s)));
        }),
      );
    });
  }
  if (!steps.length) return null;
  return {
    hide,
    run: async show => {
      await painted();
      for (const st of steps) await st(show);
    },
  };
}
