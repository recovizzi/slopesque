// Hold'em game flow: a new game, dealing a hand, what a seat may do, a move, the streets.
import { shuffle } from '../deck.js';
import { UNIT, DEFAULT_SETTINGS } from './chips.js';
import { deck } from './cards.js';
import { active, after, alive, blindOf, nextAlive } from './seats.js';
import { showdown, win } from './showdown.js';
import type { Rng } from '../ai-levels.js';
import type { Act, Holdem, Move, Settings } from './types.js';

/** A new game for these seats: the same chips for all, the first hand dealt. */
export function newGame(seats: string[], settings: Settings = DEFAULT_SETTINGS, now = Date.now()): Holdem {
  const g: Holdem = {
    seats: [...seats],
    settings,
    stacks: Object.fromEntries(seats.map(s => [s, settings.stack])),
    out: [],
    places: {},
    over: false,
    hand: 0,
    level: 0,
    sb: 10,
    bb: 20,
    levelUp: false,
    button: null,
    sbSeat: null,
    bbSeat: null,
    deck: [],
    holes: {},
    board: [],
    street: 'showdown',
    inHand: [],
    folded: [],
    bets: {},
    paid: {},
    current: 0,
    minRaise: 20,
    acted: [],
    faced: {},
    aggressor: null,
    turn: null,
    last: {},
    log: [],
    revealed: false,
    startStacks: {},
    result: null,
    startedAt: now,
  };
  dealHand(g);
  return g;
}

function put(g: Holdem, s: string, amount: number) {
  const n = Math.min(amount, g.stacks[s]!);
  g.stacks[s]! -= n;
  g.bets[s] = (g.bets[s] ?? 0) + n;
  g.paid[s] = (g.paid[s] ?? 0) + n;
  return n;
}

/** The next hand: the button moves on, the blinds (of the level reached) are posted, 2 cards each. */
export function dealHand(g: Holdem, rand: Rng = Math.random) {
  const live = alive(g);
  if (g.over || live.length < 2) return false;
  g.hand++;
  const level = g.settings.every ? Math.floor((g.hand - 1) / g.settings.every) : 0;
  g.levelUp = g.hand > 1 && level !== g.level;
  g.level = level;
  g.bb = blindOf(level);
  g.sb = g.bb / 2;
  g.button = g.button ? nextAlive(g, g.button) : live[Math.floor(rand() * live.length)]!;
  g.sbSeat = live.length === 2 ? g.button : nextAlive(g, g.button);
  g.bbSeat = nextAlive(g, g.sbSeat);
  Object.assign(g, {
    deck: shuffle(deck()),
    holes: {},
    board: [],
    street: 'preflop',
    inHand: live,
    folded: [],
    bets: {},
    paid: {},
    acted: [],
    faced: {},
    aggressor: null,
    last: {},
    log: [],
    revealed: false,
    result: null,
    startStacks: { ...g.stacks },
  });
  for (let k = 0; k < 2; k++)
    for (let i = 0; i < live.length; i++) {
      const s = after(g, g.button, x => live.includes(x) && (g.holes[x]?.length ?? 0) === k)!;
      (g.holes[s] ??= []).push(g.deck.pop()!);
    }
  const sb = put(g, g.sbSeat, g.sb),
    bb = put(g, g.bbSeat, g.bb);
  g.last[g.sbSeat] = { act: 'sb', amount: sb };
  g.last[g.bbSeat] = { act: 'bb', amount: bb };
  g.log.push(
    { by: g.sbSeat, street: 'preflop', act: 'sb', amount: sb },
    { by: g.bbSeat, street: 'preflop', act: 'bb', amount: bb },
  );
  g.current = g.bb;
  g.minRaise = g.bb; // a short big blind: the others still match the full one (TDA)
  g.turn = null;
  advance(g, g.bbSeat);
  return true;
}

/** Whether a seat still has to act on this street. */
function needs(g: Holdem, s: string) {
  if (!active(g, s) || g.stacks[s] === 0) return false;
  const behind = g.inHand.some(x => x !== s && active(g, x) && g.stacks[x]! > 0);
  if (!behind && (g.bets[s] ?? 0) >= g.current) return false; // alone with chips, nothing to match: nothing to decide
  return !g.acted.includes(s) || (g.bets[s] ?? 0) < g.current;
}

export interface Options {
  fold: boolean;
  check: boolean;
  call: number;
  raise: { min: number; max: number } | null;
  allin: number;
}
/** What a seat may do now: check or call (how much), raise to between min and max (the total of its bet), all-in. */
export function options(g: Holdem, s: string): Options | null {
  if (g.over || g.turn !== s || g.street === 'showdown') return null;
  const bet = g.bets[s] ?? 0,
    stack = g.stacks[s]!,
    owe = Math.max(0, g.current - bet),
    max = bet + stack;
  const reopened = !g.acted.includes(s) || g.current - (g.faced[s] ?? 0) >= g.minRaise;
  const others = g.inHand.some(x => x !== s && active(g, x) && g.stacks[x]! > 0);
  const min = Math.min(g.current + g.minRaise, max);
  const raise = reopened && others && max > g.current ? { min, max } : null;
  return {
    fold: true,
    check: owe === 0,
    call: Math.min(owe, stack),
    raise,
    allin: raise || max <= g.current ? max : 0,
  };
}

/** The first move the rules allow at this seat (what a robot plays when the rules refuse its own): check, else fold. */
export function firstLegal(g: Holdem, s: string): Move {
  return { act: options(g, s)?.check ? 'check' : 'fold' };
}

/** A seat's move, checked against the rules; then the next seat, street or the showdown. */
export function act(g: Holdem, s: string, m: Move) {
  const o = options(g, s);
  if (!o) return false;
  const bet = g.bets[s] ?? 0,
    before = g.current;
  let kind: Act;
  if (m.act === 'fold') {
    g.folded.push(s);
    kind = 'fold';
  } else if (m.act === 'check') {
    if (!o.check) return false;
    kind = 'check';
  } else if (m.act === 'call') {
    if (o.check) return false;
    put(g, s, o.call);
    kind = g.stacks[s] === 0 ? 'allin' : 'call';
  } else {
    const to = m.act === 'raise' ? Math.floor(m.to) : o.allin;
    if (!to || to > bet + g.stacks[s]! || (to % UNIT && to !== bet + g.stacks[s]!)) return false; // in chips (an all-in: whatever is left)
    if (to > g.current) {
      if (!o.raise || (to < o.raise.min && to !== o.raise.max)) return false; // under the minimum: only an all-in
      if (to - g.current >= g.minRaise) g.minRaise = to - g.current; // a full raise (a shorter all-in doesn't change it)
      g.current = to;
      g.aggressor = s;
    } else if (m.act !== 'allin' || to !== bet + g.stacks[s]!) return false; // all-in for less than the bet: a call
    put(g, s, to - bet);
    kind = g.stacks[s] === 0 ? 'allin' : before === 0 ? 'bet' : 'raise';
  }
  if (!g.acted.includes(s)) g.acted.push(s);
  g.faced[s] = g.current;
  const amount = kind === 'fold' || kind === 'check' ? 0 : g.bets[s]!;
  g.last[s] = { act: kind, amount };
  g.log.push({ by: s, street: g.street, act: kind, amount });
  advance(g, s);
  return true;
}

function advance(g: Holdem, from: string) {
  const live = g.inHand.filter(x => active(g, x));
  if (live.length === 1) return win(g, live[0]!);
  const next = after(g, from, x => needs(g, x));
  if (next) {
    g.turn = next;
    return;
  }
  // the street is over
  if (g.street === 'river') return showdown(g);
  const canBet = live.filter(x => g.stacks[x]! > 0).length;
  if (canBet <= 1) {
    // nobody can bet any more: the hands turned over, the board runs out
    g.revealed = true;
    while (g.board.length < 5) burnAndDeal(g, g.board.length ? 1 : 3);
    return showdown(g);
  }
  burnAndDeal(g, g.street === 'preflop' ? 3 : 1);
  g.street = g.street === 'preflop' ? 'flop' : g.street === 'flop' ? 'turn' : 'river';
  g.bets = {};
  g.current = 0;
  g.minRaise = g.bb;
  g.acted = [];
  g.faced = {};
  for (const x of live) if (g.stacks[x]! > 0) delete g.last[x];
  g.turn = after(g, g.button!, x => needs(g, x));
  if (!g.turn) advance(g, g.button!);
}

function burnAndDeal(g: Holdem, n: number) {
  g.deck.pop();
  for (let k = 0; k < n; k++) g.board.push(g.deck.pop()!);
}
