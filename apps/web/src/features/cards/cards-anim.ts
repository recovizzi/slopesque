// The card table's flights, for the queue of views (useCardsQueue) and the games' own steps: a card flies from its
// seat (or my hand) to the pile, a trick stays a moment then goes to its winner. Imperative (outside React): a flight
// is a copy of the card already drawn (its nodes cloned), the card itself hidden at its place until it lands. A flight
// flies in the table's own layers (`launch`), under its results. What flies (the plays, the trick taken): steps.ts.
import type { Play } from './game';
import { GAME, inHand, onTable, PILE, PILE_CARDS, pileOf, seatAt, WON_PILE } from './dom';

export const wait = (ms: number) => new Promise<void>(r => setTimeout(r, ms));
/** After a React update: two frames, the new table is in the page. */
export const painted = () => new Promise<void>(r => requestAnimationFrame(() => requestAnimationFrame(() => r())));

/** A box's centre, in the window. */
export const centre = (r: DOMRect) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
/** The flights' curves: a piece flying to its place (a card to the pile, the Hold'em's cards and chips), the cards
 *  gathered to the winner of a trick, a card sliding into its place (the Tarot's écart). */
export const EASE = {
  fly: 'cubic-bezier(.2,.7,.2,1)',
  gather: 'cubic-bezier(.3,.6,.3,1)',
  slide: 'cubic-bezier(.2, .7, .3, 1)',
};

/** A flying piece (`.card-fly`) put in the table (`.cards-game`, isolated: its layer `--cg-z-fly`, cards.css), never on
 *  the page — there it would pass over the results (and over the drawer covering a narrow panel); its top left corner
 *  at (x, y) in the window, whatever box holds it. The cards and chips of every game fly through here. */
export function launch(box: HTMLElement, f: HTMLElement, x: number, y: number) {
  const layer = box.querySelector<HTMLElement>(GAME) ?? box;
  if (f.parentNode !== layer) layer.append(f); // placed again (sized first): not added twice
  Object.assign(f.style, { left: `${x}px`, top: `${y}px` });
  const r = f.getBoundingClientRect(); // a box between it and the window would move it: moved back by as much
  Object.assign(f.style, { left: `${2 * x - r.left}px`, top: `${2 * y - r.top}px` });
}

let flights = 0;
/** A copy of a card on the table, for a flight: its SVG cloned (the same picture, no HTML written).
 *  The ids in it (a trump's clip and gradient) are renamed, the copy pointing to its own: the card itself is hidden
 *  while it flies, and a clip read in a hidden element hides everything. */
function flyer(el: HTMLElement, cls: string) {
  const f = document.createElement('div');
  f.className = cls;
  f.append(...[...el.childNodes].map(n => n.cloneNode(true)));
  const named = [...f.querySelectorAll('[id]')],
    k = ++flights,
    to = new Map(named.map(e => [e.id, `${e.id}-fly${k}`]));
  for (const e of named) e.id = to.get(e.id)!;
  if (named.length)
    for (const e of f.querySelectorAll('*'))
      for (const a of [...e.attributes]) {
        const v = a.value.replace(/url\(#([^)]+)\)/g, (m, id: string) => (to.has(id) ? `url(#${to.get(id)})` : m));
        if (v !== a.value) e.setAttribute(a.name, v);
      }
  return f;
}

type From = Map<string, { x: number; y: number; w: number; h: number; a: number; hand: boolean }>;
/** Where a play's cards come from, read before the table is redrawn: my hand (the card itself) or the player's seat. */
export function sources(box: HTMLElement, play: Play, mine: boolean): From {
  const seat = box.querySelector(seatAt(play.by))?.getBoundingClientRect(),
    out: From = new Map();
  for (const c of play.cards) {
    const el = mine ? box.querySelector<HTMLElement>(inHand(c.id)) : null;
    if (el)
      out.set(c.id, {
        ...centre(el.getBoundingClientRect()),
        w: el.offsetWidth,
        h: el.offsetHeight,
        a: parseFloat(el.style.getPropertyValue('--a')) || 0,
        hand: true,
      });
    else if (seat) out.set(c.id, { ...centre(seat), w: 30, h: 42, a: 0, hand: false });
  }
  return out;
}

/** The cards fly to their place on the redrawn table (hidden there until they land). */
export function flyIn(box: HTMLElement, from: From) {
  return Promise.all(
    [...from].map(([id, f]) => {
      const el = box.querySelector<HTMLElement>(onTable(id));
      if (!el) return Promise.resolve();
      const r = el.getBoundingClientRect(),
        to = centre(r),
        c = flyer(el, `card-fly ${f.hand ? 'from-hand' : 'from-seat'}`);
      Object.assign(c.style, { width: `${r.width}px`, height: `${r.height}px` });
      launch(box, c, f.x - r.width / 2, f.y - r.height / 2);
      el.style.visibility = 'hidden';
      return c
        .animate(
          [
            { transform: `rotate(${f.a}rad) scale(${f.w / r.width})` },
            { transform: `translate(${to.x - f.x}px, ${to.y - f.y}px) rotate(0) scale(1)` },
          ],
          { duration: 420, easing: EASE.fly, fill: 'forwards' },
        )
        .finished.catch(() => undefined)
        .then(() => {
          el.style.visibility = '';
          c.remove();
        });
    }),
  ).then(() => undefined);
}

/** The trick on the table gathered, then sent to its winner: my pile (bottom right), his own pile (the Coinche: kept
 *  visible, it lands there) or his seat (it fades on the way). */
export function gather(box: HTMLElement, winner: string, me: boolean) {
  const els = [...box.querySelectorAll<HTMLElement>(PILE_CARDS)];
  const own = me ? null : box.querySelector(pileOf(winner));
  const target = me ? box.querySelector(WON_PILE) : (own ?? box.querySelector(seatAt(winner)));
  const keep = me || !!own;
  const pile = box.querySelector(PILE)?.getBoundingClientRect();
  if (!els.length || !target || !pile) return Promise.resolve();
  const p = centre(pile),
    to = centre(target.getBoundingClientRect());
  return Promise.all(
    els.map((el, i) => {
      const r = el.getBoundingClientRect(),
        f = flyer(el, 'card-fly gather');
      Object.assign(f.style, { width: `${r.width}px`, height: `${r.height}px` });
      launch(box, f, r.left, r.top);
      el.style.visibility = 'hidden';
      const o = centre(r);
      return f
        .animate(
          [
            { transform: 'none', opacity: 1 },
            {
              transform: `translate(${p.x - o.x}px, ${p.y - o.y}px) rotate(${(i - els.length / 2) * 4}deg)`,
              opacity: 1,
              offset: 0.4,
            },
            {
              transform: `translate(${to.x - o.x}px, ${to.y - o.y}px) scale(${me ? 0.55 : own ? 0.35 : 0.3})`,
              opacity: keep ? 1 : 0,
            },
          ],
          { duration: 850, easing: EASE.gather, fill: 'forwards' },
        )
        .finished.catch(() => undefined)
        .then(() => f.remove());
    }),
  ).then(() => undefined);
}
