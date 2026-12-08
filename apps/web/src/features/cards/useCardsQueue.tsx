// The server's views of the card table, shown one after the other with their animations (cards-anim.ts) and their
// announcements over the table: the server sends each step at once, the table plays them in turn. A game's own steps
// live with it (holdem/holdem-step.tsx: its flights and announcements; coinche/coinche-step.tsx), lent the queue's
// tools (queue.ts). Too far behind (a hidden tab, more than 6 waiting, reduced motion): the last view at once. The
// cards on their way stay hidden at their place until they land (set on the drawn page, outside React).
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
import type { CardsView } from '@slopesque/shared';
import { useStore } from '../../app/store';
import { reducedMotion } from '../../lib/motion';
import * as A from './cards-anim';
import { coincheSaid } from './coinche/coinche-step';
import { turnedOver } from './holdem/model';
import { holdemBehind, holdemStep } from './holdem/holdem-step';
import { seatOf, type QueueTools } from './queue';
import { CallAnnounce, ChelemAnnounce, HandfulAnnounce, TakeAnnounce } from './tarot/TarotAnnounce';

/** A seat's name in a view (« Toi » for me), from the room's members now. */
const nameIn = (v: CardsView, me: string) => (id: string) => {
  const s = v.seats.find(x => x.id === id),
    u = s?.user ?? s?.credit;
  return u === me ? 'Toi' : (u && useStore.getState().room?.members.find(m => m.id === u)?.name) || s?.bot || '?';
};

export function useCardsQueue(box: RefObject<HTMLDivElement | null>, me: string) {
  const cards = useStore(s => s.room!.cards);
  const [c, setShown] = useState<CardsView>(cards),
    [showLast, setShowLast] = useState(false),
    [announce, setAnnounce] = useState<ReactElement | null>(null);
  // the Coinche: the deal whose count is shown (after its last trick); the Hold'em: the pots paid, the hands turned
  const [countFor, setCountFor] = useState<number | null>(cards.coinche?.result ? cards.coinche.deal : null);
  const [pay, setPay] = useState(false),
    [fresh, setFresh] = useState<Set<string>>(new Set());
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

  const show = (v: CardsView, last = false) => {
    // Hold'em: the hands just turned over (they flip, once)
    if (v.holdem && v.game === 'holdem') setFresh(turnedOver(shown.current.holdem, v.holdem, seatOf(v, me)));
    shown.current = v;
    setShown(v);
    setShowLast(last);
  };

  const tools: QueueTools = {
    me,
    nameIn: v => nameIn(v, me),
    said,
    hold,
    flash,
    setAnnounce,
    show: v => show(v),
    setPay,
    hideSel,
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
          const v = queue.current.at(-1)!,
            was = shown.current.holdem;
          hideSel.current.clear();
          setPay(false);
          if (v.coinche?.result) setCountFor(v.coinche.deal);
          show(v);
          queue.current = [];
          holdemBehind(tools, was, v); // behind: the winning hand all the same
          break;
        }
        const next = queue.current.shift()!,
          prev = shown.current,
          step = A.diff(prev, next);
        if (next.game === 'holdem' && next.holdem) {
          await holdemStep(tools, el, prev, next);
          continue;
        }
        const seat = seatOf(prev, me);
        const from = step.played.map(p => A.sources(el, p, p.by === seat));
        from.forEach(f => f.forEach((_, id) => hidden.current.add(id)));
        show(next, !!step.gather);
        if (from.length) {
          await A.painted();
          for (const f of from) {
            await A.flyIn(el, f);
            f.forEach((_, id) => hidden.current.delete(id));
          }
        }
        hidden.current.clear();
        if (step.gather) {
          await A.wait(700);
          await A.gather(el, step.gather, step.gather === seat);
          setShowLast(false);
        }
        const name = nameIn(next, me);
        if (step.take) await hold(said(<TakeAnnounce name={name(step.take.seat)} bid={step.take.bid} />), 2000);
        for (const h of step.handfuls)
          await hold(said(<HandfulAnnounce name={name(h.seat)} level={h.level} cards={h.cards} />), 2400);
        await coincheSaid(tools, prev, next); // the coinche, the contract, the belote, the deal's end
        if (next.coinche?.result) setCountFor(next.coinche.deal); // its last trick gathered: the count in the foreground
        if (step.chelem) await hold(said(<ChelemAnnounce name={name(step.chelem)} />), 2000);
        if (step.call) {
          const mine = step.call.taker !== seat && !!next.tarot?.hands[seat]?.some(x => x.id === step.call!.card.id);
          await hold(said(<CallAnnounce name={name(step.call.taker)} card={step.call.card} mine={mine} />), 2800);
        }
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
      box.current
        ?.querySelector<HTMLElement>(`.on-table[data-card="${CSS.escape(id)}"]`)
        ?.style.setProperty('visibility', 'hidden');
  });

  return { c, showLast, announce, countFor, pay, fresh };
}
