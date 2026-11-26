// Hold'em seats: who is alive or still in the hand, the next seat to match a rule, the pot, the blind of a level.
import { BLINDS } from './chips.js';
import type { Holdem } from './types.js';

export const blindOf = (level: number) => BLINDS[Math.min(level, BLINDS.length - 1)]!;
export const alive = (g: Holdem) => g.seats.filter(s => !g.out.includes(s));
export const active = (g: Holdem, s: string) => g.inHand.includes(s) && !g.folded.includes(s);
export const after = (g: Holdem, from: string, ok: (s: string) => boolean) => {
  const i = g.seats.indexOf(from);
  for (let k = 1; k <= g.seats.length; k++) {
    const s = g.seats[(i + k) % g.seats.length]!;
    if (ok(s)) return s;
  }
  return null;
};
export const nextAlive = (g: Holdem, from: string) => after(g, from, s => !g.out.includes(s))!;
/** The pot: everything put in during the hand. */
export const pot = (g: Pick<Holdem, 'paid'>) => Object.values(g.paid).reduce((a, b) => a + b, 0);
