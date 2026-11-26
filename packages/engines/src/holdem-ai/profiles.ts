// Hold'em robots: how each level plays.
import type { Level } from '../ai-levels.js';

/** How a level plays: each number a tendency (the duel tool, `pnpm holdem:duel`, measures them). */
export interface Profile {
  mistake: number; // a move at random, sometimes
  noise: number; // preflop: the Chen points blurred by ± noise / 2
  open: number; // preflop: the Chen points to raise first (fewer in late position, more with many players)
  limp: number; // … to call the big blind
  defend: number; // … to call a raise
  light: number; // … a re-raise in late position with 10+ points, this often
  pushFold: boolean; // a short stack: all-in or fold
  iters: number; // the deals of the Monte Carlo count
  ranges: boolean; // the opponents' hands guessed from their bets
  eqNoise: number; // the chances blurred by ± eqNoise / 2
  value: [number, number]; // the chances to bet (heads-up, several opponents)
  slow: number; // a monster checked, this often (not on the river)
  bluff: [number, number]; // a bluff when checked to (heads-up, two opponents)
  drawBluff: number; // … more with a draw (not on the river)
  pressure: number; // facing a bet: the chances needed over the pot odds…
  pressureBet: number; // … plus this × the bet / the pot (a big bet means a strong hand)
  implied: number; // a draw: the chances it may win later
  raise: [number, number]; // the chances to raise a bet
  semi: number; // a draw raised heads-up, this often
  size: [number, number]; // a bet: from size[0] × the pot, up to size[0] + size[1]
}
export const PROFILES: Record<Level, Profile> = {
  facile: {
    mistake: 0.12,
    noise: 4,
    open: 11,
    limp: 5,
    defend: 6,
    light: 0,
    pushFold: false,
    iters: 200,
    ranges: false,
    eqNoise: 0.25,
    value: [0.6, 0.66],
    slow: 0,
    bluff: [0.03, 0.03],
    drawBluff: 0,
    pressure: -0.08,
    pressureBet: 0,
    implied: 0,
    raise: [0.72, 0.78],
    semi: 0,
    size: [0.6, 0],
  },
  moyen: {
    mistake: 0.03,
    noise: 2,
    open: 9,
    limp: 7,
    defend: 8,
    light: 0,
    pushFold: true,
    iters: 800,
    ranges: false,
    eqNoise: 0,
    value: [0.6, 0.66],
    slow: 0,
    bluff: [0.08, 0.08],
    drawBluff: 0,
    pressure: 0.06,
    pressureBet: 0.08,
    implied: 0.05,
    raise: [0.72, 0.78],
    semi: 0,
    size: [0.6, 0],
  },
  fort: {
    mistake: 0,
    noise: 1,
    open: 9,
    limp: 7,
    defend: 8,
    light: 0.1,
    pushFold: true,
    iters: 2000,
    ranges: true,
    eqNoise: 0,
    value: [0.56, 0.62],
    slow: 0.2,
    bluff: [0.15, 0.06],
    drawBluff: 0.2,
    pressure: 0.06,
    pressureBet: 0.08,
    implied: 0.05,
    raise: [0.72, 0.78],
    semi: 0.15,
    size: [0.5, 0.3],
  },
};
