// Taking a seat and the order of play at the table (openspec: fix-seating-order, card-games « Prendre une place »,
// « Ordre du jeu autour de la table »): a player takes his own seat while a robot plays it for him, else a seat no
// player has held, else the one freed longest ago; he keeps it from one deal to the next; another game frees every
// seat, another number of seats keeps the players in their order; the first to speak (Tarot), the dealer (Coinche)
// and the leader (Trou du cul) move on by seat, whoever sits there — players joining in any order, leaving and coming
// back between deals. Fake timers drive the robots, a seeded random source makes the deals the same at each run.
import { Test } from '@nestjs/testing';
import { cardsChoice, type CardGameKey } from '@slopesque/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Account } from '../../src/accounts/accounts.service.js';
import { CardsActivity } from '../../src/activities/cards/cards.activity.js';
import { TableLook } from '../../src/activities/cards/look.service.js';
import { CardsTable } from '../../src/activities/cards/table.service.js';
import { RoomMembers } from '../../src/rooms/room-members.service.js';
import { RoomRegistry } from '../../src/rooms/room-registry.js';
import { RoomVoice } from '../../src/rooms/room-voice.service.js';
import { Votes } from '../../src/rooms/votes.service.js';
import { account } from '../core/fixtures.js';
import { cardTable, playUntil, seeded } from './fixture.js';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
  seeded(23);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const people = Object.fromEntries(['Léa', 'Malo', 'Zoé', 'Ana', 'Hugo'].map(n => [n, account(n)])) as Record<
  string,
  Account
>;
const nameOf = new Map(Object.values(people).map(a => [a.id, a.name]));

/** The table (the fixture's), the Cartes activity over it (taking and leaving seats), who sits where. */
async function setup() {
  const t = await cardTable();
  const module = await Test.createTestingModule({
    providers: [
      CardsActivity,
      { provide: CardsTable, useValue: t.table },
      { provide: RoomRegistry, useValue: t.registry },
      { provide: RoomVoice, useValue: t.voice },
      { provide: RoomMembers, useValue: t.members },
      { provide: Votes, useValue: { on: vi.fn() } },
      { provide: TableLook, useValue: { snapshot: vi.fn(async () => {}) } },
    ],
  }).compile();
  const cards = module.get(CardsActivity);
  const seats = () => t.rt.slots.cards.seats.map(s => (s.user ? nameOf.get(s.user) : null) ?? '-');
  const join = (n: string) => cards.join(t.rt, people[n]!);
  const leave = (n: string) => cards.leave(t.rt, people[n]!.id);
  /** The host chooses a game (its number of seats: null, the table's), as the switch does: a round cancelled first. */
  const choose = async (game: CardGameKey, players: number | null = null) => {
    await cards.cancel(t.rt, cardsChoice(game, players));
    await cards.choose(t.rt, cardsChoice(game, players));
  };
  /** The players no longer counted as players (setPlaying false), by name. */
  const unflagged = () =>
    t.members.setPlaying.mock.calls.filter(c => c[2] === false).map(c => nameOf.get(c[1] as string) ?? '?');
  const lines = () => t.voice.say.mock.calls.map(c => c[1]);
  return { ...t, cards, seats, join, leave, choose, unflagged, lines };
}

describe('taking a seat', () => {
  // the clock moves 1 s at each step: the seat freed longest ago is the one left first
  it.each([
    ['in turn: seats 1, 2, 3', ['+Léa', '+Malo', '+Zoé'], ['Léa', 'Malo', 'Zoé', '-']],
    ['seat 1 left: a seat never held first', ['+Léa', '+Malo', '-Léa', '+Zoé'], ['-', 'Malo', 'Zoé', '-']],
    [
      'Malo then Léa left: Ana at the never-held seat 4, Hugo at seat 2 (freed first)',
      ['+Léa', '+Malo', '+Zoé', '-Malo', '-Léa', '+Ana', '+Hugo'],
      ['-', 'Hugo', 'Zoé', 'Ana'],
    ],
    [
      'every seat held once: the one freed longest ago, whoever comes back',
      ['+Léa', '+Malo', '+Zoé', '+Ana', '-Zoé', '-Léa', '+Léa', '+Zoé'],
      ['Zoé', 'Malo', 'Léa', 'Ana'],
    ],
    ['a full table', ['+Léa', '+Malo', '+Zoé', '+Ana', '+Hugo'], ['Léa', 'Malo', 'Zoé', 'Ana']],
  ])('before the deal, %s', async (_, steps, want) => {
    const t = await setup();
    const said: string[] = [];
    for (const s of steps) {
      vi.advanceTimersByTime(1000);
      said.push(s[0] === '+' ? await t.join(s.slice(1)) : String(await t.leave(s.slice(1))));
    }
    expect(t.seats()).toEqual(want);
    if (_ === 'a full table') expect(said.at(-1)).toBe('full');
  });

  it('a room loaded while it shows the table: a seat at once, not « full »', async () => {
    const t = await setup();
    t.table.init(t.rt); // the room loaded again (a restart): no deal yet
    expect(t.rt.slots.cards.seats).toHaveLength(4);
    expect(await t.join('Léa')).toBe('ok');
    expect(t.seats()).toEqual(['Léa', '-', '-', '-']);
  });

  it('during a deal: a player who left takes his own seat back first; after it, the rule', async () => {
    const t = await setup();
    for (const n of ['Malo', 'Léa', 'Zoé']) await t.join(n);
    await t.tdc.deal(t.rt);
    await t.leave('Léa');
    await t.leave('Malo');
    expect(await t.join('Léa')).toBe('ok'); // his seat 2, not the never-held seat 4
    expect(t.seats()).toEqual(['-', 'Léa', 'Zoé', '-']);
    expect(t.lines().at(-1)).toMatch(/reprend sa place/);
    expect(await t.join('Ana')).toBe('ok'); // another player: the never-held seat first
    expect(t.seats()).toEqual(['-', 'Léa', 'Zoé', 'Ana']);
    for (const n of ['Zoé', 'Ana', 'Léa']) await t.leave(n); // the robots end the round
    expect(await playUntil(() => t.rt.slots.tdc?.turn === null)).toBe(true);
    expect(await t.join('Léa')).toBe('ok'); // her seat no longer hers: the one freed longest ago (Malo's)
    expect(t.seats()).toEqual(['Léa', '-', '-', '-']);
  });
});

describe('the host changes the table', () => {
  it.each([
    ['another game: every seat freed', 'coinche', null, ['-', '-', '-', '-'], ['Léa', 'Malo', 'Zoé']],
    ['another game during a deal: the same', 'holdem', 3, ['-', '-', '-'], ['Léa', 'Malo', 'Zoé']],
    ['the same game: the seats kept', 'tdc', null, ['Léa', 'Malo', 'Zoé', '-'], []],
    ['the same game, more seats: kept in their order', 'tdc', 5, ['Léa', 'Malo', 'Zoé', '-', '-'], []],
    ['the same game, fewer seats: the last one loses his', 'tdc', 3, ['Léa', 'Malo', 'Zoé'], []],
  ] as const)('%s', async (what, game, players, want, freed) => {
    const t = await setup();
    for (const n of ['Léa', 'Malo', 'Zoé']) await t.join(n);
    if (what.includes('during')) await t.tdc.deal(t.rt);
    await t.choose(game, players);
    expect(t.seats()).toEqual(want);
    expect(t.unflagged().sort()).toEqual([...freed].sort());
    const said = t.lines().filter(l => l.startsWith('Changement de jeu'));
    expect(said).toHaveLength(freed.length ? 1 : 0);
  });

  it('fewer seats: who has no seat left is told and no longer a player', async () => {
    const t = await setup();
    await t.choose('tdc', 5);
    for (const n of ['Léa', 'Malo', 'Zoé', 'Ana', 'Hugo']) await t.join(n);
    await t.choose('tdc', 3);
    expect(t.seats()).toEqual(['Léa', 'Malo', 'Zoé']);
    expect(t.unflagged().sort()).toEqual(['Ana', 'Hugo']);
    expect(t.lines().at(-1)).toBe(
      `Plus de place pour ${people.Ana!.id}, ${people.Hugo!.id} : la table passe à 3 places.`,
    );
  });

  it('another game: each one takes a seat again in the order they come', async () => {
    const t = await setup();
    for (const n of ['Léa', 'Malo']) await t.join(n);
    await t.choose('coinche');
    expect(t.lines()).toContain(
      'Changement de jeu : les places sont libres, chacun reprend une place (« Prendre une place »).',
    );
    for (const n of ['Malo', 'Léa']) await t.join(n);
    expect(t.seats()).toEqual(['Malo', 'Léa', '-', '-']);
    await t.choose('tdc'); // back to the Trou du cul: a new table again, nobody remembered
    await t.leave('Léa'); // not seated: nothing
    for (const n of ['Zoé', 'Léa']) await t.join(n);
    expect(t.seats()).toEqual(['Zoé', 'Léa', '-', '-']);
  });
});

describe('the first to speak moves on by seat, whoever sits there', () => {
  /** Players take seats in a different order before each deal, and leave once it is dealt (the robots play it out). */
  const orders = [['Léa', 'Malo'], ['Zoé', 'Léa', 'Malo'], ['Malo'], ['Ana', 'Zoé', 'Léa', 'Malo'], ['Hugo', 'Léa']];

  it('Tarot at 4: seat 1, 2, 3, 4, then 1 again (a deal everyone passed counts)', async () => {
    const t = await setup();
    for (const order of orders) {
      for (const n of order) await t.join(n);
      expect(
        t
          .seats()
          .filter(n => n !== '-')
          .sort(),
      ).toEqual([...order].sort()); // all seated, wherever
      await t.tarot.deal(t.rt);
      const g = t.rt.slots.tarot!,
        k = g.deal - 1;
      expect(g.seats).toEqual([0, 1, 2, 3].map(i => `s${(k + i) % 4}`));
      expect(g.turn).toBe(`s${k % 4}`);
      for (const n of order) await t.leave(n);
      expect(await playUntil(() => !!t.rt.slots.tarot?.result)).toBe(true); // all passing: dealt again by itself
    }
    expect(t.rt.slots.tarot!.deal).toBeGreaterThanOrEqual(orders.length);
  });

  it('Coinche: the dealer seat 4, then 1, 2, 3…; his left speaks first (players coming and going)', async () => {
    const t = await setup(),
      seen = new Map<number, { dealer: string; first: string }>();
    let came = false;
    t.events.emitEach.mockImplementation(async rt => {
      const g = rt.slots.coinche.game; // each deal's dealer and first word, as the table shows them
      if (g && g.speeches.length && !seen.has(g.deal)) seen.set(g.deal, { dealer: g.dealer, first: g.speeches[0]!.by });
      if (g?.deal === 3 && g.phase === 'play' && !came) {
        came = true;
        for (const n of orders[3]!) await t.join(n); // seated in the middle of a deal, gone before its end
        for (const n of orders[3]!) await t.leave(n);
      }
    });
    for (const n of orders[1]!) await t.join(n);
    await t.coinche.deal(t.rt);
    for (const n of orders[1]!) await t.leave(n);
    expect(await playUntil(() => t.rt.slots.coinche.game!.over)).toBe(true);
    expect(seen.size).toBeGreaterThanOrEqual(4);
    for (const [deal, { dealer, first }] of seen) {
      expect(dealer, `deal ${deal}`).toBe(`s${(3 + deal - 1) % 4}`);
      expect(first, `deal ${deal}`).toBe(`s${(3 + deal) % 4}`);
    }
  });

  it('Trou du cul: the next round, the Trou du cul leads, even with another player on his seat', async () => {
    const t = await setup();
    for (const n of orders[0]!) await t.join(n);
    await t.tdc.deal(t.rt);
    for (const n of orders[0]!) await t.leave(n);
    expect(await playUntil(() => t.rt.slots.tdc?.turn === null)).toBe(true);
    const roles = t.rt.slots.tdc!.roles,
      tdc = Object.keys(roles).find(s => roles[s] === 'tdc')!;
    for (const n of orders[3]!) await t.join(n);
    await t.tdc.deal(t.rt);
    expect(t.rt.slots.tdc!.turn).toBe(tdc);
  });
});
