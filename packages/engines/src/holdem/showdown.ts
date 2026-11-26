// Hold'em showdown: the pot, side pots, awards, the end of a hand, the host ending the game.
import { UNIT } from './chips.js';
import { evaluate, handName } from './cards.js';
import { active, alive, pot } from './seats.js';
import type { Award, Holdem } from './types.js';

/** The others folded: the pot to the last one, no showdown (his cards shown at the end all the same). */
export function win(g: Holdem, s: string) {
  const amount = pot(g);
  g.stacks[s]! += amount;
  const e = evaluate([...g.holes[s]!, ...g.board]); // shown anyway, to understand the hand's end (not a TDA rule)
  g.result = {
    awards: [{ amount, winners: [s], hand: handName(e), side: 0 }],
    uncontested: true,
    shown: [s],
    best: { [s]: { cat: e.cat, name: handName(e), five: e.five.map(c => c.id) } },
    won: { [s]: amount },
    out: [],
  };
  endHand(g);
}

/** The pots by levels of what was put in: each pot, and who may win it (folded players pay, never win). */
export function pots(g: Pick<Holdem, 'inHand' | 'folded' | 'paid'>) {
  const live = g.inHand.filter(s => !g.folded.includes(s));
  const levels = [...new Set(live.map(s => g.paid[s] ?? 0))].filter(x => x > 0).sort((a, b) => a - b);
  const out: { amount: number; seats: string[] }[] = [];
  let prev = 0;
  for (const level of levels) {
    const amount = g.inHand.reduce((n, s) => n + Math.max(0, Math.min(g.paid[s] ?? 0, level) - prev), 0);
    if (amount) out.push({ amount, seats: live.filter(s => (g.paid[s] ?? 0) >= level) });
    prev = level;
  }
  const rest = g.inHand.reduce((n, s) => n + Math.max(0, (g.paid[s] ?? 0) - prev), 0);
  if (rest && out.length) out.at(-1)!.amount += rest;
  return out;
}

export function showdown(g: Holdem) {
  g.street = 'showdown';
  g.turn = null;
  g.revealed = true;
  const live = g.inHand.filter(x => active(g, x));
  const ev = Object.fromEntries(live.map(s => [s, evaluate([...g.holes[s]!, ...g.board])]));
  const order = [...live].sort((a, b) => dist(g, a) - dist(g, b)); // from the left of the button (the odd chip)
  const awards: Award[] = [],
    won: Record<string, number> = {};
  let side = 0;
  for (const p of pots(g)) {
    if (p.seats.length === 1) {
      g.stacks[p.seats[0]!]! += p.amount;
      continue;
    } // a bet nobody called: back to its player
    const best = Math.max(...p.seats.map(s => ev[s]!.score)),
      winners = order.filter(s => p.seats.includes(s) && ev[s]!.score === best);
    const share = Math.floor(p.amount / winners.length / UNIT) * UNIT; // in chips: the odd ones (5 each) from the left of the button
    let odd = p.amount - share * winners.length;
    for (const w of winners) {
      const n = share + Math.min(odd, UNIT);
      odd -= n - share;
      g.stacks[w]! += n;
      won[w] = (won[w] ?? 0) + n;
    }
    awards.push({ amount: p.amount, winners, hand: handName(ev[winners[0]!]!), side: side++ });
  }
  const best = Object.fromEntries(
    live.map(s => [s, { cat: ev[s]!.cat, name: handName(ev[s]!), five: ev[s]!.five.map(c => c.id) }]),
  );
  g.result = { awards, uncontested: false, shown: live, best, won, out: [] };
  endHand(g);
}
const dist = (g: Holdem, s: string) =>
  (g.seats.indexOf(s) - g.seats.indexOf(g.button!) + g.seats.length - 1) % g.seats.length;

/** The hand's end: the players without chips are out (their place: the ones out in the same hand by their chips at
 *  its start); the last one with chips wins the game. */
function endHand(g: Holdem) {
  g.street = 'showdown';
  g.turn = null;
  g.bets = {};
  const busted = g.inHand
    .filter(s => g.stacks[s] === 0)
    .sort((a, b) => (g.startStacks[a] ?? 0) - (g.startStacks[b] ?? 0));
  for (const s of busted) {
    g.places[s] = alive(g).length;
    g.out.push(s);
  }
  g.result!.out = busted;
  const live = alive(g);
  if (live.length === 1) {
    g.places[live[0]!] = 1;
    g.over = true;
  }
}

/** The host ends the game: the seats still in are placed by their chips (a hand in progress: its chips given back). */
export function finish(g: Holdem) {
  if (g.over) return false;
  const live = alive(g),
    chips = (s: string) => g.stacks[s]! + (g.street === 'showdown' ? 0 : (g.paid[s] ?? 0));
  live
    .sort((a, b) => chips(b) - chips(a) || g.seats.indexOf(a) - g.seats.indexOf(b))
    .forEach((s, i) => {
      g.places[s] = i + 1;
    });
  if (g.street !== 'showdown') {
    for (const s of g.inHand) g.stacks[s]! += g.paid[s] ?? 0;
    g.paid = {};
    g.bets = {};
  }
  g.street = 'showdown';
  g.turn = null;
  g.over = true;
  return true;
}
