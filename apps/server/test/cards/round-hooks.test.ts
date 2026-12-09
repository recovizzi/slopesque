// Each game's rules at the steps of the round the table runs (rounds.ts; the CardGame's hooks, table.ts): the Trou du
// cul's count in the finishing order, the Tarot's new deal when everyone passed (nothing counted), the Hold'em's game
// ended when no player is left in it, the Coinche's points counted at each deal, and a round of several deals going on
// with « Distribuer » once its table stopped between two. Fake timers drive the robots, a seeded random source makes
// the deals the same at each run.
import { Tdc } from '@slopesque/engines';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cardTable, playUntil, seeded } from './fixture.js';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
  seeded(53);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('Trou du cul', () => {
  it('its count: each role’s points, in the finishing order; said in one line', async () => {
    const t = await cardTable();
    await t.table.deal(t.rt, 'tdc');
    expect(await playUntil(() => t.rt.slots.tdc?.turn === null)).toBe(true);
    const round = t.rt.slots.tdc!,
      count = t.tdc.count(t.rt)!;
    expect(count.rows.map(r => [r.seat, r.pts])).toEqual(round.out.map(s => [s, Tdc.ROLES[round.roles[s]!].points]));
    expect(t.voice.say.mock.calls.map(c => c[1])).toContain((await count.lines())[0]);
    expect(t.tdc.next(t.rt)).toBeNull(); // the round over: nothing comes next
  });
});

describe('Tarot', () => {
  it('everyone passed: nothing counted, a new deal after a moment, its first speaker the next seat', async () => {
    const t = await cardTable(),
      decide = t.tarot.decide.bind(t.tarot);
    vi.spyOn(t.tarot, 'decide').mockImplementation(async (rt, seat) =>
      rt.slots.tarot!.phase === 'bid' ? { bid: 'pass' } : decide(rt, seat),
    );
    await t.table.deal(t.rt, 'tarot');
    const first = t.rt.slots.tarot!;
    expect(await playUntil(() => first.phase === 'done', 1)).toBe(true);
    expect(t.tarot.next(t.rt, 1)).toEqual({ deal: 'new', what: 'a new deal (everyone passed)', ms: 1500 });
    expect(await playUntil(() => t.rt.slots.tarot !== first, 10)).toBe(true);
    const second = t.rt.slots.tarot!;
    expect([second.deal, second.seats[0]]).toEqual([first.deal + 1, first.seats[1]]);
    expect(t.scores.add).not.toHaveBeenCalled();
    expect(t.palmares.record).not.toHaveBeenCalled();
    expect(t.voice.say.mock.calls.map(c => c[1])).toContain('Tout le monde a passé : nouvelle donne.');
  });
});

describe("Texas Hold'em", () => {
  it('robots alone (nobody credited): the game ends after its first hand; nobody scores', async () => {
    const t = await cardTable();
    await t.table.deal(t.rt, 'holdem');
    expect(await playUntil(() => !!t.rt.slots.holdem.game?.over)).toBe(true);
    expect(t.rt.slots.holdem.game!.hand).toBe(1);
    expect(t.scores.add).not.toHaveBeenCalled();
    expect(t.palmares.record).not.toHaveBeenCalled();
    expect(t.voice.say.mock.calls.at(-1)![1]).toMatch(/^Fin de la partie de Texas Hold'em \(1 main\) : 1\. /);
  });
});

describe('Coinche', () => {
  it('counted at each deal: the next deal credits each seat again, its count to come', async () => {
    const t = await cardTable(),
      c = t.rt.slots.cards;
    await t.table.deal(t.rt, 'coinche');
    const g = t.rt.slots.coinche.game!;
    expect(await playUntil(() => c.settled, 1, 200_000)).toBe(true);
    c.seats = c.seats.map(s => ({ ...s, player: s.id === 's0' ? 'u-lea' : s.player })); // Léa took seat 1 since
    const deal = g.deal;
    expect(await playUntil(() => g.deal > deal, 1, 200_000)).toBe(true);
    expect([c.settled, c.paid, c.seats[0]!.scorer]).toEqual([false, {}, 'u-lea']);
  });
});

describe('a round of several deals stopped between two (its failures)', () => {
  it.each([
    ['holdem', (t: Awaited<ReturnType<typeof cardTable>>) => t.rt.slots.holdem.game?.hand ?? 0],
    ['coinche', (t: Awaited<ReturnType<typeof cardTable>>) => t.rt.slots.coinche.game?.deal ?? 0],
  ] as const)(
    '%s: « Distribuer » deals its next deal; refused while the next step is on its way',
    async (key, deal) => {
      const t = await cardTable(),
        rules = t.table.game(key);
      await t.table.deal(t.rt, key);
      const state = rules.state(t.rt),
        c = t.rt.slots.cards;
      c.seats = c.seats.map(s => (s.id === 's0' ? { ...s, scorer: 'u-lea' } : s)); // Léa left during it: it goes on
      expect(await playUntil(() => rules.inRound(t.rt) && rules.turn(t.rt) === null, 1, 200_000)).toBe(true);
      await expect(t.table.deal(t.rt, key)).rejects.toThrow('Une partie est en cours.'); // the next deal on its way
      t.table.rounds.stop(t.rt);
      const before = deal(t);
      await t.table.deal(t.rt, key);
      expect(rules.state(t.rt)).toBe(state);
      expect(deal(t)).toBe(before + 1);
    },
  );
});
