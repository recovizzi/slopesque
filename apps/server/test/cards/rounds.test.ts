// The lifecycle of a round, the same for every game (openspec: refactor-card-rounds; rounds.ts), played once for each
// of the four games: « Distribuer » (the room plays the game, Cartes entered, then the opening lines; refused during a
// round), a player's move checked the same way (seated, his turn; cards:pass where the game has none), the clock of
// the turn after a move, the count made once (points, Palmarès, the seats of the players who left freed and said),
// a robot's move the rules refuse (the first legal move instead). Fake timers drive the robots, a seeded random source
// makes the deals the same at each run.
import { Logger } from '@nestjs/common';
import { Table } from '@slopesque/engines';
import { cardsChoice, type CardGameKey } from '@slopesque/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CardGame } from '../../src/activities/cards/table.js';
import { loggedErrors, playUntil, seeded, unhandledDuring } from './fixture.js';
import { people, setup } from './seating-setup.js';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
  seeded(47);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

type T = Awaited<ReturnType<typeof setup>>;
const GAMES: { key: CardGameKey; busy: string }[] = [
  { key: 'tdc', busy: 'Une manche est en cours.' },
  { key: 'tarot', busy: 'Une donne est en cours.' },
  { key: 'holdem', busy: 'Une partie est en cours.' },
  { key: 'coinche', busy: 'Une partie est en cours.' },
];
const id = (name: string) => people[name]!.id;
const seatOf = (t: T, name: string) => Table.seatOfUser(t.rt.slots.cards.seats, id(name))?.id ?? null;
const game = (t: T, key: CardGameKey): CardGame => t.table.game(key);

/** The game chosen, these players seated, then dealt. */
async function dealt(key: CardGameKey, names: string[]) {
  const t = await setup();
  await t.choose(key);
  for (const n of names) await t.join(n);
  await t.table.deal(t.rt, key);
  return t;
}

describe('« Distribuer »', () => {
  it.each(GAMES)(
    '$key: credited seats, the room plays it (Cartes entered), then its lines; refused during it',
    async g => {
      const t = await dealt(g.key, ['Léa']);
      const c = t.rt.slots.cards;
      expect(c.seats.find(s => s.id === seatOf(t, 'Léa'))?.scorer).toBe(id('Léa'));
      expect([c.settled, c.paid]).toEqual([false, {}]);
      expect(t.registry.setLive).toHaveBeenCalledWith(t.rt, 'cards', g.key);
      expect(t.switcher.enter).toHaveBeenCalledExactlyOnceWith(t.rt, cardsChoice(g.key));
      const entered = t.switcher.enter.mock.invocationCallOrder[0]!,
        opened = t.voice.say.mock.invocationCallOrder.filter(o => o > entered);
      expect(opened.length).toBeGreaterThan(0); // the opening lines, once the room plays it
      await expect(t.table.deal(t.rt, g.key)).rejects.toThrow(g.busy);
    },
  );
});

describe("a player's move", () => {
  it.each(GAMES)('$key: not seated, not his turn: refused alike; his move restarts the clock of the turn', async g => {
    const t = await dealt(g.key, ['Léa', 'Malo']);
    await expect(t.table.move(t.rt, id('Zoé'), { play: [] })).rejects.toThrow("Tu n'es pas à la table.");
    const waiting = ['Léa', 'Malo'].find(n => seatOf(t, n) !== t.table.turnOf(t.rt))!;
    await expect(t.table.move(t.rt, id(waiting), { play: [] })).rejects.toThrow("Ce n'est pas ton tour.");
    // the robots play until a player's turn, which lasts 10 s; his move starts the clock again
    expect(await playUntil(() => ['Léa', 'Malo'].some(n => seatOf(t, n) === t.table.turnOf(t.rt)))).toBe(true);
    const me = ['Léa', 'Malo'].find(n => seatOf(t, n) === t.table.turnOf(t.rt))!;
    await vi.advanceTimersByTimeAsync(10_000);
    const g1 = game(t, g.key);
    await t.table.play(t.rt, id(me), g1, seat => g1.firstLegal(t.rt, seat));
    expect(t.rt.slots.cards.turnSince).toBe(Date.now());
  });

  it.each([
    ['tarot', 'Au Tarot, on ne passe pas : joue une carte.'],
    ['holdem', "Au Hold'em, utilise les boutons de mise."],
    ['coinche', 'À la Coinche, on ne passe pas un pli : joue une carte.'],
  ] as const)('%s: cards:pass at my turn is refused (the game has no pass of a trick)', async (key, error) => {
    const t = await dealt(key, ['Léa']);
    expect(await playUntil(() => seatOf(t, 'Léa') === t.table.turnOf(t.rt))).toBe(true);
    const before = structuredClone(game(t, key).state(t.rt));
    await expect(t.table.move(t.rt, id('Léa'), { pass: true })).rejects.toThrow(error);
    expect(game(t, key).state(t.rt)).toEqual(before);
  });
});

describe('the count', () => {
  it.each(GAMES)(
    '$key: made once; the seats of the players who left freed, said; the round no longer played',
    async g => {
      const t = await dealt(g.key, ['Léa', 'Malo']);
      const lea = seatOf(t, 'Léa')!,
        malo = seatOf(t, 'Malo')!;
      await t.leave('Léa');
      await t.leave('Malo');
      expect(await playUntil(() => t.rt.slots.cards.settled, 1, 200_000)).toBe(true); // the first count
      const c = t.rt.slots.cards;
      // each seat's points to its last player, even gone: his Palmarès entry, his points (a zero not written)
      expect([c.paid[lea], c.paid[malo]]).toEqual([id('Léa'), id('Malo')]);
      const recorded = t.palmares.record.mock.calls.map(([, game, data]) => [game, data]);
      expect(recorded).toHaveLength(2);
      for (const n of ['Léa', 'Malo']) {
        expect(recorded).toContainEqual([g.key, expect.objectContaining({ player: id(n), humanCount: 2 })]);
        expect(t.members.emit).toHaveBeenCalledWith(t.rt, id(n));
      }
      expect(t.scores.add.mock.calls.every(([, , key, pts]) => key === g.key && pts !== 0)).toBe(true);
      // their seats are robots' now, said once each
      expect(c.seats.filter(s => s.id === lea || s.id === malo).map(s => s.scorer)).toEqual([null, null]);
      for (const n of ['Léa', 'Malo'])
        expect(t.lines().filter(l => l === `${n} a quitté la table : un robot prend sa place.`)).toHaveLength(1);
      // the round over is no longer played; the Coinche's game goes on to its next deal
      expect(t.registry.setLive).toHaveBeenLastCalledWith(t.rt, 'cards', g.key === 'coinche' ? 'coinche' : null);
      const counted = t.palmares.record.mock.calls.length;
      await t.table.after(t.rt, t.table.turnOf(t.rt)); // looked at again: counted once
      expect(t.palmares.record).toHaveBeenCalledTimes(counted);
    },
    // the robots play a whole game to its count (Hold'em: 2 to 3.5 s alone, more than the unit project's 5 s under load)
    30_000,
  );
});

/** A move each game's rules refuse at a robot's first turn. */
const REFUSED: Record<CardGameKey, unknown> = {
  tdc: { play: [] },
  tarot: { discard: [] },
  holdem: { act: 'raise', to: 1 },
  coinche: { say: { kind: 'surcoinche' } },
};

describe("a robot's move the rules refuse", () => {
  it.each(GAMES)('$key: the first legal move instead, said in the log; the round goes on', async g => {
    const t = await setup(),
      errors = loggedErrors(),
      warned = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => {}),
      rules = game(t, g.key);
    await t.choose(g.key);
    const decide = vi.spyOn(rules, 'decide').mockReturnValueOnce(REFUSED[g.key]),
      first = vi.spyOn(rules, 'firstLegal'),
      play = vi.spyOn(rules, 'play');
    const unhandled = await unhandledDuring(async () => {
      await t.table.deal(t.rt, g.key);
      expect(await playUntil(() => decide.mock.calls.length > 1)).toBe(true);
    });
    expect(unhandled).toEqual([]);
    expect(warned.mock.calls.map(c => String(c[0]))).toEqual([
      `room TEST-ROOM, ${g.key}: the rules refused robot ${decide.mock.calls[0]![1]}'s move: the first legal one instead`,
    ]);
    expect(first).toHaveBeenCalledOnce();
    expect(play.mock.calls.slice(0, 2).map(c => c[2])).toEqual([REFUSED[g.key], first.mock.results[0]!.value]);
    expect(play.mock.results.slice(0, 2).map(r => r.value === null)).toEqual([true, false]);
    expect(errors).not.toHaveBeenCalled();
  });
});
