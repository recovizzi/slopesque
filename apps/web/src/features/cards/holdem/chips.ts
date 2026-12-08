// The Texas Hold'em's chips and betting in numbers (no DOM): the chips' looks and piles, the chips I click, the sizes
// of a raise, what my clicked chips make, the call and all-in buttons. The rules of the game: engines' Holdem.
import { Holdem as H } from '@slopesque/engines';
import type { ChipTone } from '../model';
import { fmt, plural, sum } from './model';

type G = H.Holdem;

// ------------------------------------------------------------------ chips
/** The chips: 5 white, 25 red, 100 black, 500 purple, 1 000 yellow, 5 000 blue. Their colours are the `.chip-<name>`
 *  classes of the table's chips.css (`name` is also the class suffix). */
export const CHIP_LOOK: Record<number, { name: ChipTone }> = {
  5: { name: 'blanc' },
  25: { name: 'rouge' },
  100: { name: 'noir' },
  500: { name: 'violet' },
  1000: { name: 'jaune' },
  5000: { name: 'bleu' },
};
/** A chip's look (an unknown value: the white one's). */
export const chipLook = (v: number) => CHIP_LOOK[v] ?? CHIP_LOOK[5]!;
/** The value written on a chip: « 25 », « 1k ». */
export const chipLabel = (v: number) => (v >= 1000 ? `${v / 1000}k` : String(v));
/** A pile of one value: the chips drawn (up to `max`), the count written beyond, its title. */
export const pileOf = (v: number, n: number, max: number) => ({
  shown: Math.min(n, max),
  more: n > max ? `×${n}` : null,
  title: `${n} jeton${plural(n)} de ${fmt(v)}`,
});
/** The chips clicked, as they were (four 25 stay four red chips), from the biggest. */
export const grouped = (vs: number[]): [number, number][] =>
  [...new Set(vs)].sort((a, b) => b - a).map(v => [v, vs.filter(x => x === v).length]);
/** A chip clicked in my rack: on my bet, unless it is more than my bank. */
export const addChip = (pending: number[], v: number, stack: number) =>
  sum(pending) + v <= stack ? [...pending, v] : pending;
/** A size of raise chosen (`v` on top of my bet): my bet in the fewest chips. */
export const presetChips = (v: number, stack: number) =>
  H.chipsOf(Math.min(stack, v)).flatMap(([c, n]) => Array<number>(n).fill(c));

// ------------------------------------------------------------------ betting
/** The sizes of a raise (its total): the minimum, half the pot, the pot (after calling), all-in. */
export function sizes(g: G, me: string) {
  const o = H.options(g, me);
  if (!o?.raise) return null;
  const owe = o.call,
    pot = H.pot(g),
    clamp = (x: number) => Math.min(o.raise!.max, Math.max(o.raise!.min, Math.round(x / H.UNIT) * H.UNIT));
  return {
    min: o.raise.min,
    half: clamp(g.current + (pot + owe) / 2),
    pot: clamp(g.current + pot + owe),
    max: o.raise.max,
  };
}

/** What my clicked chips make: the move they'd be (and its button), or why not yet. */
export function pendingMove(g: G, me: string, pending: number): { move: H.Move | null; label: string } {
  const o = H.options(g, me);
  if (!o || pending <= 0) return { move: null, label: 'Clique tes jetons pour miser' };
  const bet = g.bets[me] ?? 0,
    max = bet + (g.stacks[me] ?? 0),
    to = Math.min(max, bet + pending);
  if (to >= max && max > bet) return { move: { act: 'allin' }, label: `Tapis ${fmt(max)}` };
  if (to < g.current) return { move: null, label: `Encore ${fmt(g.current - to)} pour suivre` };
  if (to === g.current) return { move: { act: 'call' }, label: `Suivre ${fmt(o.call)}` };
  if (!o.raise) return { move: null, label: 'Plus de relance possible : suis' };
  if (to < o.raise.min) return { move: null, label: `Relance minimum : ${fmt(o.raise.min)}` };
  return { move: { act: 'raise', to }, label: `${g.current === 0 ? 'Miser' : 'Relancer à'} ${fmt(to)}` };
}

/** The call button: speak (nothing to pay), call, or call with everything I have. */
export const callLabel = (o: H.Options, stack: number) =>
  o.check ? 'Parler' : o.call >= stack ? `Suivre — tapis ${fmt(o.call)}` : `Suivre ${fmt(o.call)}`;
/** All-in is more than calling: its own button. */
export const allinApart = (g: G, me: string, o: H.Options) =>
  o.allin > g.current && o.allin > (g.bets[me] ?? 0) + o.call;
