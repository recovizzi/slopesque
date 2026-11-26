// Tarot view: what a seat is allowed to see of the deal.
import type { Suit } from '../deck.js';
import type { Kind, TCard, Tarot } from './cards.js';

/** What a seat sees: its own hand (the others' as backs), the chien and the écart only for the taker while he makes
 *  it, the partner at 5 only once revealed (or to himself). */
export function tarotView(t: Tarot, seat: string | null): Tarot {
  const back = (cs: TCard[]) => cs.map((_, i) => ({ id: `x${i}`, kind: 'suit' as Kind, r: 0, s: 'S' as Suit }));
  const taker = seat !== null && seat === t.taker;
  return {
    ...t,
    hands: Object.fromEntries(Object.entries(t.hands).map(([id, h]) => [id, id === seat ? h : back(h)])),
    chien: t.phase === 'dog' ? t.chien : back(t.chien), // Prise, Garde: the chien is shown to everyone
    ecart: (taker && (t.bid === 'prise' || t.bid === 'garde')) || t.phase === 'done' ? t.ecart : back(t.ecart), // Garde sans / contre: nobody sees the chien
    partner: t.revealed || t.phase === 'done' || (seat !== null && seat === t.partner) ? t.partner : null,
  };
}
