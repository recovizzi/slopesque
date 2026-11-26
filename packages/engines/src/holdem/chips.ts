// Hold'em chips: the stack, blind and chip constants, the default settings, an amount as chips.
import type { Settings } from './types.js';

/** The starting stacks the host can choose (the protocol's HOLDEM_STACKS). */
export const STACKS = [500, 1000, 2000, 5000] as const;
/** The blinds up every N hands (0: never), the host's choice (the protocol's HOLDEM_EVERY). */
export const EVERY = [5, 10, 20, 0] as const;
export const DEFAULT_SETTINGS: Settings = { stack: 1000, every: 10 };
/** The big blind of each level (the small one is half): 10 / 20, 20 / 40, 30 / 60… */
export const BLINDS = [
  20, 40, 60, 80, 120, 160, 200, 300, 400, 600, 800, 1000, 1500, 2000, 3000, 4000, 6000, 8000, 10000, 15000, 20000,
  30000, 40000, 60000, 80000, 100000,
];
export const MAX_SEATS = 8;
/** The chips: every amount is a multiple of the smallest (5), so that it is paid in chips. */
export const CHIP_VALUES = [5, 25, 100, 500, 1000, 5000];
export const UNIT = 5;
/** An amount in the fewest chips (a bet, the pot): [value, count] from the biggest. */
export function chipsOf(amount: number): [number, number][] {
  const out: [number, number][] = [];
  let rest = Math.max(0, Math.floor(amount / UNIT) * UNIT);
  for (const v of [...CHIP_VALUES].reverse()) {
    const n = Math.floor(rest / v);
    if (n) {
      out.push([v, n]);
      rest -= n * v;
    }
  }
  return out;
}
/** A bank as a player keeps it (a playable mix, small chips too): [value, count] from the smallest. 1 000 → 5 × 5,
 *  7 × 25, 3 × 100, 1 × 500. */
export function rackOf(amount: number): [number, number][] {
  const out: [number, number][] = [];
  let rest = Math.max(0, Math.floor(amount / UNIT) * UNIT);
  CHIP_VALUES.forEach((v, i) => {
    const next = CHIP_VALUES[i + 1];
    if (!next) {
      if (rest) out.push([v, rest / v]);
      rest = 0;
      return;
    }
    let n = (rest % next) / v; // what the bigger chips can't make
    if (rest - n * v >= next * 2) n += next / v; // and one bigger chip in change
    if (n) {
      out.push([v, n]);
      rest -= n * v;
    }
  });
  return out;
}
