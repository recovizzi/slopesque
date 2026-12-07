// The proof that a refactor of a robot keeps its decisions: seeded games of every game at every level (and one with
// the levels mixed), every decision recorded in the order it is taken, then the next number the random source gives
// (so the draws, their number and their order, are pinned too). The duels (`pnpm tarot:duel`…) measure a robot's
// strength on average; this test says whether a given choice changed at all. A diff of
// __snapshots__/robots-trace.test.ts.snap is a change of what a robot plays, deliberate or not.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Coinche as C, CoincheAI, Holdem as H, HoldemAI, Tarot as T, TarotAI, Tdc } from './index.js';
import { mulberry32, seeded } from './test-support.js';

beforeEach(() => void vi.useFakeTimers().setSystemTime(0));
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

type Level = 'facile' | 'moyen' | 'fort';
const LEVELS: Level[] = ['facile', 'moyen', 'fort'];
/** The levels of a game: one level for all the seats, or (`mixed`) the three in turn. */
const PLANS = [...LEVELS, 'mixed'] as const;
const levelAt = (plan: (typeof PLANS)[number], i: number): Level => (plan === 'mixed' ? LEVELS[i % 3]! : plan);

/** What each game of a plan records: its decisions, then the next number of the random source. */
const trace = (
  plan: (typeof PLANS)[number],
  game: number,
  run: (rng: () => number, say: (s: string) => void) => void,
) => {
  const rng = mulberry32(1000 * game + 17),
    out: string[] = [];
  seeded(game);
  run(rng, s => out.push(s));
  out.push(`next ${rng().toFixed(8)} ${Math.random().toFixed(8)}`);
  return out.join(' ');
};
/** The seeds of a plan's games: few for the costly levels (« fort », and the mixed plan which plays it), many for the cheap. */
const games = (plan: (typeof PLANS)[number], costly: number, cheap: number) =>
  Array.from({ length: plan === 'facile' || plan === 'moyen' ? cheap : costly }, (_, i) => i + 1);
const ids = (cards: { id: string }[]) => cards.map(c => c.id).join(',');

describe('Tarot robots', () => {
  const play = (players: number, plan: (typeof PLANS)[number], game: number) =>
    trace(plan, game, (rng, say) => {
      const seats = ['a', 'b', 'c', 'd', 'e'].slice(0, players),
        level = (id: string) => levelAt(plan, seats.indexOf(id));
      let t = T.deal(seats, null);
      for (let hand = 0; hand < 2; hand++) {
        for (let s = 0; s < 400 && t.phase !== 'done'; s++) {
          const me = t.phase === 'dog' || t.phase === 'call' ? t.taker! : t.turn!,
            d = TarotAI.decide(T.tarotView(t, me), me, level(me), rng, T.play);
          if ('bid' in d) {
            say(`${me}:${d.bid}`);
            T.bid(t, me, d.bid);
          } else if ('call' in d) {
            say(`${me}:call ${d.call}`);
            T.call(t, me, d.call);
          } else if ('discard' in d) {
            say(`${me}:discard ${ids(d.discard)}`);
            T.discard(t, d.discard);
          } else {
            say(`${me}:${d.play.id}${d.handful ? `+h${d.handful}` : ''}`);
            if (d.handful) T.declareHandful(t, me, d.handful);
            T.play(t, me, d.play);
          }
        }
        say(`marks ${JSON.stringify(t.result?.marks)}`);
        t = T.deal(seats, t);
      }
    });
  it.each(PLANS)(
    'decides the same at 4 (%s)',
    plan => {
      expect(games(plan, 2, 8).map(g => play(4, plan, g))).toMatchSnapshot();
    },
    120_000,
  );
  it.each(PLANS)(
    'decides the same at 5 (%s)',
    plan => {
      expect(games(plan, 1, 4).map(g => play(5, plan, g))).toMatchSnapshot();
    },
    120_000,
  );
  it('the simplest bots of the engine decide the same', () => {
    expect(
      trace('moyen', 4, (_, say) => {
        const seats = ['a', 'b', 'c', 'd'];
        const t = T.deal(seats, null);
        for (let s = 0; s < 400 && t.phase !== 'done'; s++) {
          const me = t.phase === 'dog' || t.phase === 'call' ? t.taker! : t.turn!;
          if (t.phase === 'bid') {
            const b = TarotAI.botBid(t, me);
            say(`${me}:${b}`);
            T.bid(t, me, b);
          } else if (t.phase === 'call') {
            const c = TarotAI.botCall(t);
            say(`${me}:call ${c}`);
            T.call(t, me, c);
          } else if (t.phase === 'dog') {
            const d = TarotAI.botDiscard(t);
            say(`${me}:discard ${ids(d)}`);
            T.discard(t, d);
          } else {
            const c = TarotAI.botPlay(t, me);
            say(`${me}:${c.id}`);
            T.play(t, me, c);
          }
        }
        say(`marks ${JSON.stringify(t.result?.marks)}`);
      }),
    ).toMatchSnapshot();
  });
});

describe("Hold'em robots", () => {
  const play = (players: number, plan: (typeof PLANS)[number], game: number) =>
    trace(plan, game, (rng, say) => {
      const seats = ['a', 'b', 'c', 'd', 'e', 'f'].slice(0, players),
        g = H.newGame(seats, { stack: players === 2 ? 300 : 500, every: 3 });
      for (let n = 0; n < (players === 2 ? 12 : 4) && !g.over; n++) {
        for (let k = 0; k < 400 && g.turn; k++) {
          const me = g.turn!,
            m = HoldemAI.decide(H.holdemView(g, me), me, levelAt(plan, seats.indexOf(me)), rng);
          say(`${me}:${m.act}${'to' in m && m.to !== undefined ? m.to : ''}`);
          H.act(g, me, m);
        }
        say(`stacks ${JSON.stringify(g.stacks)}`);
        if (!g.over) H.dealHand(g);
      }
    });
  it.each(PLANS)(
    'decides the same heads-up (%s)',
    plan => {
      expect(games(plan, 2, 8).map(g => play(2, plan, g))).toMatchSnapshot();
    },
    120_000,
  );
  it.each(PLANS)(
    'decides the same at 6 (%s)',
    plan => {
      expect(games(plan, 2, 8).map(g => play(6, plan, g))).toMatchSnapshot();
    },
    120_000,
  );
});

describe('Coinche robots', () => {
  const play = (plan: (typeof PLANS)[number], game: number) =>
    trace(plan, game, (rng, say) => {
      const seats = ['a', 'b', 'c', 'd'],
        g = C.newGame(seats);
      g.dealer = seats[game % 4]!;
      for (let hand = 0; hand < 2; hand++) {
        C.dealHand(g, false);
        for (let k = 0; k < 80 && g.phase !== 'done'; k++) {
          const me = g.turn!,
            d = CoincheAI.decide(C.coincheView(g, me), me, levelAt(plan, seats.indexOf(me)), rng);
          if ('say' in d) {
            say(`${me}:${JSON.stringify(d.say)}`);
            C.bid(g, me, d.say);
          } else {
            say(`${me}:${d.play.id}`);
            C.play(g, me, d.play);
          }
        }
        say(`score ${JSON.stringify(g.result?.score)}`);
      }
    });
  it.each(PLANS)(
    'decides the same (%s)',
    plan => {
      expect(games(plan, 3, 10).map(g => play(plan, g))).toMatchSnapshot();
    },
    120_000,
  );
});

describe('Trou du cul robot', () => {
  it('decides the same', () => {
    expect(
      [3, 5].map(n =>
        trace('moyen', n, (_, say) => {
          const seats = ['a', 'b', 'c', 'd', 'e'].slice(0, n);
          let t = Tdc.deal(seats, null, id => id);
          for (let hand = 0; hand < 3; hand++) {
            for (let k = 0; k < 600 && t.turn; k++) {
              const me = t.turn!,
                m = Tdc.botMove(Tdc.tdcView(t, me), me);
              if ('play' in m) {
                say(`${me}:${ids(m.play)}`);
                Tdc.play(t, me, m.play);
              } else {
                say(`${me}:pass`);
                Tdc.pass(t, me);
              }
            }
            say(`roles ${JSON.stringify(t.roles)}`);
            t = Tdc.deal(seats, t, id => id);
          }
        }),
      ),
    ).toMatchSnapshot();
  });
});
