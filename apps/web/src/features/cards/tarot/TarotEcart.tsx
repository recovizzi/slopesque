// My écart building up (TarotMe.tsx, the chien taken): a small pile at the left of my hand, under my trumps' pill — as
// many places as the écart (6 at 4, 3 at 5), the empty ones dashed, filled one after the other — and its count; a card
// of the pile clicked goes back to my hand. A card going to the pile, or coming back, slides from where it was
// (useFlight: the card itself, drawn at its new place, moved back by the gap and let go); nothing moves with
// `prefers-reduced-motion`. Spec: openspec refactor-architecture, card-games « L'écart sous le tapis ».
import { useLayoutEffect, useRef, type RefObject } from 'react';
import type { Tarot as TA } from '@slopesque/engines';
import { cssVars, Pressable } from '../../../design';
import { reducedMotion } from '../../../lib/motion';
import { EASE } from '../cards-anim';
import { ecartLabel, takeBackLabel } from './announces';
import { TarotCard } from './TarotCard';

/** A card's slide to its new place (choice-card.css' moves: short). */
const SLIDE_MS = 260;
/** Each place of the pile turns a little, as cards dropped one by one (in steps of --tarot-ecart-tilt). */
const TILT = [-1, 0.6, -0.3, 1, -0.6, 0.3];

/** A card moved from one place to another in `box` (the function returned, `(from, to, scaled)`: two selectors, when it
 *  is clicked):
 *  after the next render, the card at `to` slides from where `from` was — its `translate`, over its own transform, and
 *  its `scale` from the size it had (`scaled`: only for a card turning around its middle, not one of the fan, which
 *  turns around a point far below it). */
export function useFlight(box: RefObject<HTMLElement | null>) {
  const pending = useRef<{ to: string; from: DOMRect; scaled: boolean } | null>(null);
  useLayoutEffect(() => {
    const p = pending.current;
    pending.current = null;
    const el = p && box.current?.querySelector<HTMLElement>(p.to),
      to = el?.getBoundingClientRect();
    if (!p || !el || !to?.width || reducedMotion()) return;
    const dx = p.from.left + p.from.width / 2 - (to.left + to.width / 2),
      dy = p.from.top + p.from.height / 2 - (to.top + to.height / 2);
    el.animate(
      [
        { translate: `${dx}px ${dy}px`, scale: p.scaled ? String(p.from.width / to.width) : '1' },
        { translate: '0 0', scale: '1' },
      ],
      { duration: SLIDE_MS, easing: EASE.slide },
    );
  });
  return (from: string, to: string, scaled: boolean) => {
    const el = box.current?.querySelector(from);
    if (el) pending.current = { to, from: el.getBoundingClientRect(), scaled };
  };
}

/** The pile of my écart: its places, the cards chosen in the order they came, its count. */
export function EcartPile({
  cards,
  size,
  onBack,
}: {
  cards: TA.TCard[];
  size: number;
  /** A card of the pile clicked: back to my hand. */
  onBack: (id: string) => void;
}) {
  return (
    <div className="tarot-ecart" role="group" aria-label={ecartLabel(cards.length, size)}>
      <span className="tarot-ecart-count" aria-hidden="true">
        {'Écart '}
        <b>{`${cards.length} / ${size}`}</b>
      </span>
      <span className="tarot-ecart-places">
        {Array.from({ length: size }, (_, k) => {
          const c = cards[k];
          return c ? (
            <Pressable
              key={c.id}
              className="tarot-ecart-card"
              data-ecart={c.id}
              aria-label={takeBackLabel(c)}
              title={takeBackLabel(c)}
              style={cssVars({ tilt: TILT[k % TILT.length] })}
              onClick={() => onBack(c.id)}
            >
              <TarotCard card={c} className="small" />
            </Pressable>
          ) : (
            <span key={`free-${k}`} className="tarot-ecart-free" />
          );
        })}
      </span>
    </div>
  );
}
