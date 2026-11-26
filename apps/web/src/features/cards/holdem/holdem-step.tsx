// The Hold'em's steps in the table's queue of views (useCardsQueue): a step's flights (cards from the deck, chips to
// the felt, to the pot, to the winners — holdem-anim.tsx), then what is announced: an all-in (said a moment, the table
// goes on), the blinds up, a player out, the game's winner; the hand's end in the foreground while the pot waits.
import type { CardsView } from '@slopesque/shared';
import { Holdem as HE } from '@slopesque/engines';
import { wait } from '../cards-anim';
import { seatOf, type QueueTools } from '../queue';
import * as HA from './holdem-anim';
import { AllinAnnounce, HandAnnounce, LevelAnnounce, OutAnnounce, WinAnnounce } from './HoldemAnnounce';

const holdemOf = (v: CardsView) => v.holdem as unknown as HE.Holdem;

/** The hand's end: one pot's winner, his cards and the board, its name. */
const handSaid = (q: QueueTools, v: CardsView, award: HE.Award) => {
  const g = holdemOf(v);
  return q.said(
    <HandAnnounce g={g} award={award} name={q.nameIn(v)} me={seatOf(v, q.me)} pots={g.result!.awards.length} />,
  );
};

/** The step from `prev` to `next`: its flights, then what is announced. */
export async function holdemStep(q: QueueTools, el: HTMLElement, prev: CardsView, next: CardsView) {
  const a = prev.game === 'holdem' ? prev.holdem : null,
    b = next.holdem!,
    seat = seatOf(next, q.me),
    name = q.nameIn(next);
  const reveal = async () => {
    // the hand's end in the foreground: each pot, its winner's cards + the board, the hand's name
    for (const aw of b.result?.awards ?? []) {
      q.setAnnounce(handSaid(q, next, aw));
      await wait(HA.T.read);
    }
    q.setAnnounce(null);
  };
  const p = HA.plan(el, a, b, seat, () => q.setPay(false), reveal);
  q.hideSel.current = new Set(p?.hide ?? []);
  q.setPay(!!p && !!a && a.hand === b.hand && a.street !== 'showdown' && b.street === 'showdown' && !!b.result);
  q.show(next);
  const same = !!a && a.startedAt === b.startedAt;
  if (same)
    for (const [s, l] of Object.entries(b.last))
      if (l.act === 'allin' && a!.last[s]?.act !== 'allin')
        q.flash(q.said(<AllinAnnounce name={name(s)} amount={b.bets[s] || l.amount} />), 1300);
  if (same && b.hand !== a!.hand && b.levelUp) await q.hold(q.said(<LevelAnnounce sb={b.sb} bb={b.bb} />), 1800);
  if (p)
    await p.run(el, sel => {
      q.hideSel.current.delete(sel);
      el.querySelectorAll<HTMLElement>(sel).forEach(x => {
        x.style.visibility = '';
      });
    });
  q.hideSel.current.clear();
  q.setPay(false);
  if (!same) return;
  for (const s of b.out.filter(x => !a!.out.includes(x)))
    await q.hold(q.said(<OutAnnounce name={name(s)} place={b.places[s] ?? 0} me={s === seat} />), 2000);
  if (b.over && !a!.over) {
    const w = Object.keys(b.places).find(x => b.places[x] === 1);
    if (w) await q.hold(q.said(<WinAnnounce name={name(w)} me={w === seat} />), 2400);
  }
}

/** Too far behind, the last view shown at once (`was`: the hand shown before): a hand just ended is still said. */
export function holdemBehind(q: QueueTools, was: CardsView['holdem'], v: CardsView) {
  const h = v.holdem;
  if (h?.street !== 'showdown' || !h.result) return;
  if (was && was.startedAt === h.startedAt && was.hand === h.hand && was.street === 'showdown') return;
  q.flash(handSaid(q, v, h.result.awards[0]!), HA.T.read);
}
