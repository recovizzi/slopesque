// The Hold'em's steps in the table's queue of views (useCardsQueue): a step's flights (cards from the deck, chips to
// the felt, to the pot, to the winners — holdem-anim.tsx), then what is announced: an all-in (said a moment, the table
// goes on), the blinds up, a player out, the game's winner; the hand's end in the foreground while the pot waits.
import type { CardsView, HoldemView } from '@slopesque/shared';
import { Holdem as HE } from '@slopesque/engines';
import { HOLDEM_T } from '@slopesque/shared/pacing';
import { wait } from '../cards-anim';
import type { GameSteps, QueueTools } from '../game';
import { seatOf } from '../steps';
import * as HA from './holdem-anim';
import { AllinAnnounce, HandAnnounce, LevelAnnounce, OutAnnounce, WinAnnounce } from './HoldemAnnounce';
import { turnedOver } from './model';

/** What the queue keeps for the Hold'em: the pot being paid (the banks shown without it), the hands just turned over
 *  (they flip, once). */
export interface HoldemQueue {
  pay: boolean;
  fresh: ReadonlySet<string>;
}
declare module '../game' {
  interface CardGameQueues {
    holdem: HoldemQueue;
  }
}
type Q = QueueTools<'holdem'>;
const paying = (pay: boolean) => (s: HoldemQueue) => ({ ...s, pay });

/** The hand's end: one pot's winner, his cards and the board, its name (`g`: the game in the view `v`). */
const handSaid = (q: Q, v: CardsView, g: HoldemView, award: HE.Award) => {
  return q.said(
    <HandAnnounce g={g} award={award} name={q.nameIn(v)} me={seatOf(v, q.me)} pots={g.result!.awards.length} />,
  );
};

/** The step from `prev` to `next`: its flights, then what is announced. */
async function holdemStep(q: Q, el: HTMLElement, prev: CardsView, next: CardsView) {
  const a = prev.game === 'holdem' ? prev.holdem : null,
    b = next.holdem!,
    seat = seatOf(next, q.me),
    name = q.nameIn(next);
  const reveal = async () => {
    // the hand's end in the foreground: each pot, its winner's cards + the board, the hand's name
    for (const aw of b.result?.awards ?? []) {
      q.setAnnounce(handSaid(q, next, b, aw));
      await wait(HOLDEM_T.read);
    }
    q.setAnnounce(null);
  };
  const p = HA.plan(el, { a, b, me: seat, payDone: () => q.update(paying(false)), reveal });
  q.hideSel.current = new Set(p?.hide ?? []);
  q.update(paying(!!p && !!a && a.hand === b.hand && a.street !== 'showdown' && b.street === 'showdown' && !!b.result));
  q.show(next);
  const same = !!a && a.startedAt === b.startedAt;
  if (same)
    for (const [s, l] of Object.entries(b.last))
      if (l.act === 'allin' && a!.last[s]?.act !== 'allin')
        q.flash(q.said(<AllinAnnounce name={name(s)} amount={b.bets[s] || l.amount} />), 1300);
  if (same && b.hand !== a!.hand && b.levelUp)
    await q.hold(q.said(<LevelAnnounce sb={b.sb} bb={b.bb} />), HOLDEM_T.levelUp);
  if (p)
    await p.run(sel => {
      q.hideSel.current.delete(sel);
      el.querySelectorAll<HTMLElement>(sel).forEach(x => {
        x.style.visibility = '';
      });
    });
  q.hideSel.current.clear();
  q.update(paying(false));
  if (!same) return;
  for (const s of b.out.filter(x => !a!.out.includes(x)))
    await q.hold(q.said(<OutAnnounce name={name(s)} place={b.places[s] ?? 0} me={s === seat} />), HOLDEM_T.out);
  if (b.over && !a!.over) {
    const w = Object.keys(b.places).find(x => b.places[x] === 1);
    if (w) await q.hold(q.said(<WinAnnounce name={name(w)} me={w === seat} />), 2400);
  }
}

/** Too far behind, the last view shown at once (`was`: the hand shown before): a hand just ended is still said. */
function holdemBehind(q: Q, was: CardsView['holdem'], v: CardsView) {
  const h = v.holdem;
  if (h?.street !== 'showdown' || !h.result) return;
  if (was && was.startedAt === h.startedAt && was.hand === h.hand && was.street === 'showdown') return;
  q.flash(handSaid(q, v, h, h.result.awards[0]!), HOLDEM_T.read);
}

export const HOLDEM_STEPS: GameSteps<'holdem'> = {
  initial: () => ({ pay: false, fresh: new Set() }),
  showing: (s, prev, next, seat) => ({ ...s, fresh: turnedOver(prev.holdem, next, seat) }),
  step: (q, el, prev, next) => holdemStep(q, el, prev, next),
  behind(q, was, v) {
    q.update(paying(false));
    holdemBehind(q, was.holdem, v); // behind: the winning hand all the same
  },
};
