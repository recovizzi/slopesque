// The server's views of the card table, shown one after the other with their animations and their announcements over
// the table: the server sends each step at once, the table plays them in turn, each by the step of the game it shows
// (its entry's `steps`, game.ts), lent the queue's tools — the common flights of the cards played (cards-anim.ts), the
// announcements, the game's own queue state. Too far behind (a hidden tab, more than 6 waiting, reduced motion): the
// last view at once. The cards on their way stay hidden at their place until they land (set on the drawn page,
// outside React).
import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
  type RefObject,
} from 'react';
import { CARD_GAMES, type CardGameKey, type CardsView } from '@slopesque/shared';
import { useStore } from '../../app/store';
import { reducedMotion } from '../../lib/motion';
import * as A from './cards-anim';
import { onTable } from './dom';
import type { CardFlights, QueueOf, QueueStates, QueueTools } from './game';
import { cardGame } from './games';
import { newPlays, roundOf, seatOf } from './steps';

/** A seat's name in a view (« Toi » for me), from the room's members now. */
const nameIn = (v: CardsView, me: string) => (id: string) => {
  const s = v.seats.find(x => x.id === id),
    u = s?.player ?? s?.scorer;
  return u === me ? 'Toi' : (u && useStore.getState().room?.members.find(m => m.id === u)?.name) || s?.bot || '?';
};

/** Every game's queue state when the stage opens on `c`. */
const initialQueues = (c: CardsView) =>
  Object.fromEntries(CARD_GAMES.map(({ key }) => [key, cardGame(key).steps.initial(c)])) as QueueStates;
/** The queue states with game `k`'s replaced. */
const put = <K extends CardGameKey>(s: QueueStates, k: K, v: QueueOf<K>): QueueStates => ({ ...s, [k]: v });

export function useCardsQueue(box: RefObject<HTMLDivElement | null>, me: string) {
  const cards = useStore(s => s.room!.cards);
  const [c, setShown] = useState<CardsView>(cards),
    [showLast, setShowLast] = useState(false),
    [announce, setAnnounce] = useState<ReactElement | null>(null),
    [queues, setQueues] = useState<QueueStates>(() => initialQueues(cards));
  const shown = useRef(c),
    queue = useRef<CardsView[]>([]),
    busy = useRef(false),
    hidden = useRef(new Set<string>()),
    hideSel = useRef(new Set<string>()),
    seq = useRef(0);

  // an announcement: a new key each time (its animation replays)
  const said = (n: ReactNode) => (
    <div className="announce" key={++seq.current}>
      {n}
    </div>
  );
  const hold = async (a: ReactElement, ms: number) => {
    setAnnounce(a);
    await A.wait(ms);
    setAnnounce(null);
  };
  /** Said a moment while the table goes on. */
  const flash = (a: ReactElement, ms: number) => {
    setAnnounce(a);
    setTimeout(() => setAnnounce(x => (x === a ? null : x)), ms);
  };

  /** A view of game `k` about to be shown: its game's queue state (the Hold'em's hands just turned over). */
  const showing = <K extends CardGameKey>(k: K, v: CardsView) => {
    const next = cardGame(k).steps.showing,
      view = roundOf(v, k),
      prev = shown.current,
      seat = seatOf(v, me);
    if (next && view) setQueues(s => put(s, k, next(s[k], prev, view, seat)));
  };
  const show = (v: CardsView, last = false) => {
    showing(v.game, v);
    shown.current = v;
    setShown(v);
    setShowLast(last);
  };

  /** The common flights: the cards played since `prev` fly from their seat (or my hand) to their place in `next`, then
   *  a trick just taken is shown a moment and gathered to its winner. */
  const fly = async <K extends CardGameKey>(
    k: K,
    el: HTMLElement,
    prev: CardsView,
    next: CardsView,
    f: CardFlights<K>,
  ) => {
    const a = prev.game === k ? roundOf(prev, k) : null,
      b = roundOf(next, k),
      same = !!a && !!b && f.sameDeal(a, b),
      played = a && b && same ? newPlays(a, b, f) : [],
      gather = a && b && same && f.taken ? f.taken(a, b) : null,
      seat = seatOf(prev, me);
    const from = played.map(p => A.sources(el, p, p.by === seat));
    from.forEach(x => x.forEach((_, id) => hidden.current.add(id)));
    show(next, !!gather);
    if (from.length) {
      await A.painted();
      for (const x of from) {
        await A.flyIn(el, x);
        x.forEach((_, id) => hidden.current.delete(id));
      }
    }
    hidden.current.clear();
    if (gather) {
      await A.wait(700);
      await A.gather(el, gather, gather === seat);
      setShowLast(false);
    }
  };

  const toolsFor = <K extends CardGameKey>(k: K): QueueTools<K> => ({
    me,
    nameIn: v => nameIn(v, me),
    said,
    hold,
    flash,
    setAnnounce,
    show: v => show(v),
    fly: (el, prev, next, f) => fly(k, el, prev, next, f),
    hideSel,
    update: f => setQueues(s => put(s, k, f(s[k]))),
  });

  /** From `prev` to `next`, by the step of the game `next` shows (no round of it yet: shown at once). */
  const step = async <K extends CardGameKey>(k: K, el: HTMLElement, prev: CardsView, next: CardsView) => {
    const view = roundOf(next, k);
    if (view) await cardGame(k).steps.step(toolsFor(k), el, prev, next, view);
    else show(next);
  };
  /** Too far behind: `v` shown at once (`was`: the view shown before), and what its game still says or sets. */
  const behind = <K extends CardGameKey>(k: K, was: CardsView, v: CardsView) => {
    hideSel.current.clear();
    show(v);
    cardGame(k).steps.behind?.(toolsFor(k), was, v);
  };

  // declared before the effect that calls it (React Compiler: no function used before its declaration)
  const play = async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      while (queue.current.length) {
        const el = box.current;
        if (!el || queue.current.length > 6 || document.hidden || reducedMotion()) {
          // too far behind: the last view
          const v = queue.current.at(-1)!;
          queue.current = [];
          behind(v.game, shown.current, v);
          break;
        }
        const next = queue.current.shift()!;
        await step(next.game, el, shown.current, next);
      }
    } finally {
      busy.current = false;
    }
  };

  // a new view: queued, and played unless the queue is already playing (play() reads the latest render)
  const playQueue = useEffectEvent(() => void play());
  useEffect(() => {
    queue.current.push(cards);
    playQueue();
  }, [cards]);

  useLayoutEffect(() => {
    // the pieces on their way (cards, the Hold'em's chips) stay hidden at their place until they land
    for (const sel of hideSel.current)
      box.current?.querySelectorAll<HTMLElement>(sel).forEach(x => x.style.setProperty('visibility', 'hidden'));
    for (const id of hidden.current)
      box.current?.querySelector<HTMLElement>(onTable(id))?.style.setProperty('visibility', 'hidden');
  });

  return { c, showLast, announce, queues };
}
