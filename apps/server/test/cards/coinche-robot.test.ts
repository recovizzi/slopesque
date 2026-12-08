// A Coinche robot's move whose aftermath fails (a chat line or the table's event not sent: the database or the
// sockets gone, as when the server stops) — the reproduction of the crash of 7.7: the robot's fallback played
// `legal[0]` for its seat on the state its own move had already changed, threw « Carte impossible » out of the
// timer, and the unhandled rejection stopped the whole server. Then a robot's move the rules refuse: the first legal
// one on the same state instead.
import { Logger } from '@nestjs/common';
import type * as Engines from '@slopesque/engines';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cardTable, loggedErrors, playUntil, seeded, unhandledDuring } from './fixture.js';

/** The robots' next word or card made impossible (once each). */
const wrong = vi.hoisted(() => ({ bid: false, play: false }));
vi.mock('@slopesque/engines', async importOriginal => {
  const m = await importOriginal<typeof Engines>();
  const decide: typeof m.CoincheAI.decide = (...a) => {
    const d = m.CoincheAI.decide(...a);
    if (wrong.bid && 'say' in d) {
      wrong.bid = false;
      return { say: { kind: 'bid', value: 85, suit: 'S' } };
    }
    if (wrong.play && 'play' in d) {
      wrong.play = false;
      return { play: { ...d.play, id: 'not-in-hand' } };
    }
    return d;
  };
  return { ...m, CoincheAI: { ...m.CoincheAI, decide } };
});

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
  seeded(7);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('Coinche robots', () => {
  it("a robot's move whose aftermath fails: played once, logged, nothing unhandled, the deal goes on", async () => {
    const t = await cardTable(),
      errors = loggedErrors();
    let failed: { by: string; left: number } | null = null;
    t.events.emitEach.mockImplementation(async rt => {
      const g = rt.slots.coinche.game;
      if (!failed && g?.phase === 'play' && g.trick.length === 1) {
        const by = g.trick[0]!.by;
        failed = { by, left: g.hands[by]!.length };
        throw new Error('the sockets are gone');
      }
    });
    const unhandled = await unhandledDuring(async () => {
      await t.table.deal(t.rt, 'coinche');
      await playUntil(() => !!failed, 20);
      await playUntil(() => t.rt.slots.coinche.game?.phase === 'done', 50);
    });
    expect(unhandled).toEqual([]);
    expect(failed).toEqual({ by: expect.any(String), left: 7 });
    expect(errors.mock.calls[0]![0]).toMatch(/^room TEST-ROOM \(.+\), coinche: a robot's move .*failed: the sockets/);
    // the robot played its card once (no second move on the changed state), and the deal was played to its end
    const g = t.rt.slots.coinche.game!;
    expect(g.phase).toBe('done');
    const first = g.tricks[g.winners[0]!]![0]!;
    expect(new Set(first.map(p => p.by)).size).toBe(4);
    expect(g.winners).toHaveLength(8);
  });

  it("a robot's word or card the rules refuse: the first legal one instead, said in the log, the game goes on", async () => {
    const t = await cardTable(),
      errors = loggedErrors(),
      warned = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});
    Object.assign(wrong, { bid: true, play: true });
    const unhandled = await unhandledDuring(async () => {
      await t.table.deal(t.rt, 'coinche');
      expect(await playUntil(() => !wrong.bid && !wrong.play, 20)).toBe(true); // a deal played (not all passing)
      expect(await playUntil(() => t.rt.slots.coinche.game?.phase === 'done', 20)).toBe(true);
    });
    expect(unhandled).toEqual([]);
    expect([wrong.bid, wrong.play]).toEqual([false, false]);
    expect(warned.mock.calls.map(c => String(c[0]))).toEqual([
      expect.stringMatching(
        /^room TEST-ROOM, coinche: the rules refused robot s\d's move: the first legal one instead$/,
      ),
      expect.stringMatching(
        /^room TEST-ROOM, coinche: the rules refused robot s\d's move: the first legal one instead$/,
      ),
    ]);
    expect(errors).not.toHaveBeenCalled();
    expect(t.rt.slots.coinche.game!.winners).toHaveLength(8);
  });
});
