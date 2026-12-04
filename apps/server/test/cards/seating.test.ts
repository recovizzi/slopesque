// Taking a seat and the order of play at the table (openspec: fix-seating-order, card-games « Prendre une place »,
// « Ordre du jeu autour de la table »): a player takes his own seat — the last he held, nobody seated there since —
// each time he comes back, else a seat no player has held, else the one freed longest ago; he keeps it from one deal
// to the next; any activity change frees every seat (the same game after the Chat too), another number of seats keeps
// the players in their order and is never fewer than them; the first to speak (Tarot), the dealer (Coinche)
// and the leader (Trou du cul) move on by seat, whoever sits there — players joining in any order, leaving and coming
// back between deals. Fake timers drive the robots, a seeded random source makes the deals the same at each run.
import { Test } from '@nestjs/testing';
import { cardsChoice, type CardGameKey } from '@slopesque/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Account } from '../../src/accounts/accounts.service.js';
import { UserError } from '../../src/errors.js';
import { CardsActivity } from '../../src/activities/cards/cards.activity.js';
import { CardsSettings } from '../../src/activities/cards/settings.service.js';
import { TableLook } from '../../src/activities/cards/look.service.js';
import { CardsTable } from '../../src/activities/cards/table.service.js';
import { SEATS_FREED } from '../../src/activities/cards/table.js';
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
const HOST = 'u-host';

async function setup() {
  const t = await cardTable();
  t.rt.room = { ...t.rt.room, hostId: HOST };
  const module = await Test.createTestingModule({
    providers: [
      CardsActivity,
      CardsSettings,
      { provide: CardsTable, useValue: t.table },
      { provide: RoomRegistry, useValue: t.registry },
      { provide: RoomVoice, useValue: t.voice },
      { provide: RoomMembers, useValue: t.members },
      { provide: Votes, useValue: { on: vi.fn() } },
      { provide: TableLook, useValue: { snapshot: vi.fn(async () => {}) } },
    ],
  }).compile();
  const cards = module.get(CardsActivity),
    settings = module.get(CardsSettings);
  const seats = () => t.rt.slots.cards.seats.map(s => (s.user ? nameOf.get(s.user) : null) ?? '-');
  const join = (n: string) => cards.join(t.rt, people[n]!);
  const leave = (n: string) => cards.leave(t.rt, people[n]!.id);
  /** The host chooses a game (its number of seats: null, the table's), as the switch does: another game is another
   *  session (its round cancelled, its seats freed: cancel); the same game, only another number of seats. */
  const choose = async (game: CardGameKey, players: number | null = null) => {
    if (game !== t.rt.slots.cards.game) await cards.cancel(t.rt, cardsChoice(game, players));
    await cards.choose(t.rt, cardsChoice(game, players));
  };
  /** The host switches to the Chat. */
  const chat = async () => {
    await cards.cancel(t.rt, { activity: 'chat' });
    await cards.choose(t.rt, { activity: 'chat' });
  };
  /** The players no longer counted as players (setPlaying false), by name. */
  const unflagged = () => t.members.setPlaying.mock.calls.filter(c => c[2] === false).map(c => nameOf.get(c[1]) ?? '?');
  const lines = () => t.voice.say.mock.calls.map(c => c[1]);
  return { ...t, cards, settings, seats, join, leave, choose, chat, unflagged, lines };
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
      'each one back to his own seat, whatever the order',
      ['+Léa', '+Malo', '+Zoé', '+Ana', '-Zoé', '-Léa', '+Léa', '+Zoé'],
      ['Léa', 'Malo', 'Zoé', 'Ana'],
    ],
    [
      'every seat held once: another player takes the one freed longest ago',
      ['+Léa', '+Malo', '+Zoé', '+Ana', '-Zoé', '-Léa', '+Hugo'],
      ['-', 'Malo', 'Hugo', 'Ana'],
    ],
    [
      'his seat held by another since: the rule (the spec’s scenario)',
      ['+Léa', '+Malo', '-Léa', '-Malo', '+Zoé', '+Ana', '+Hugo', '-Hugo', '+Léa'],
      ['-', 'Léa', 'Zoé', 'Ana'],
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

  it('a player who left takes his own seat back, during the deal and after it, deals later too', async () => {
    const t = await setup();
    for (const n of ['Malo', 'Léa', 'Zoé']) await t.join(n);
    await t.tdc.deal(t.rt);
    await t.leave('Léa');
    await t.leave('Malo');
    expect(await t.join('Léa')).toBe('ok'); // her seat 2, not the never-held seat 4
    expect(t.seats()).toEqual(['-', 'Léa', 'Zoé', '-']);
    expect(t.lines().at(-1)).toMatch(/reprend sa place/);
    expect(await t.join('Ana')).toBe('ok'); // another player: the never-held seat first
    expect(t.seats()).toEqual(['-', 'Léa', 'Zoé', 'Ana']);
    for (const n of ['Zoé', 'Ana', 'Léa']) await t.leave(n); // the robots end the round
    expect(await playUntil(() => t.rt.slots.tdc?.turn === null)).toBe(true);
    expect(await t.join('Zoé')).toBe('ok'); // each one his own seat, even after the round
    expect(await t.join('Léa')).toBe('ok');
    expect(t.seats()).toEqual(['-', 'Léa', 'Zoé', '-']);
    expect(t.lines().at(-1)).toMatch(/reprend sa place/);
    await t.leave('Léa');
    await t.tdc.deal(t.rt); // another round, then another: her seat still hers
    await t.leave('Zoé');
    expect(await playUntil(() => t.rt.slots.tdc?.turn === null)).toBe(true);
    expect(await t.join('Malo')).toBe('ok');
    expect(await t.join('Léa')).toBe('ok');
    expect(t.seats()).toEqual(['Malo', 'Léa', '-', '-']);
  });
});

describe('the host changes the table', () => {
  it.each([
    ['another game: every seat freed', 'coinche', null, ['-', '-', '-', '-'], ['Léa', 'Malo', 'Zoé'], 'game'],
    ['another game during a deal: the same', 'holdem', 3, ['-', '-', '-'], ['Léa', 'Malo', 'Zoé'], 'game'],
    ['the same game: the seats kept', 'tdc', null, ['Léa', 'Malo', 'Zoé', '-'], [], null],
    ['the same game, more seats: kept in their order', 'tdc', 5, ['Léa', 'Malo', 'Zoé', '-', '-'], [], null],
    ['the same game, as many seats as players: the robot goes', 'tdc', 3, ['Léa', 'Malo', 'Zoé'], [], null],
  ] as const)('%s', async (what, game, players, want, freed, line) => {
    const t = await setup();
    for (const n of ['Léa', 'Malo', 'Zoé']) await t.join(n);
    if (what.includes('during')) await t.tdc.deal(t.rt);
    await t.choose(game, players);
    expect(t.seats()).toEqual(want);
    expect(t.unflagged().sort()).toEqual([...freed].sort());
    expect(t.lines().filter(l => l === SEATS_FREED.game)).toHaveLength(line ? 1 : 0);
  });

  it('the Chat, then the same game: every seat freed, nobody remembered, each one takes a seat again', async () => {
    const t = await setup();
    for (const n of ['Léa', 'Malo']) await t.join(n);
    await t.leave('Malo');
    await t.chat();
    expect(t.seats()).toEqual(['-', '-', '-', '-']);
    expect(t.unflagged().sort()).toEqual(['Léa', 'Malo']);
    expect(t.lines().at(-1)).toBe(SEATS_FREED.activity);
    await t.choose('tdc');
    for (const n of ['Malo', 'Léa']) await t.join(n); // Malo first: seat 1, though he held seat 2
    expect(t.seats()).toEqual(['Malo', 'Léa', '-', '-']);
  });

  it('a round dealt from the Chat keeps its seats when the room switches to it', async () => {
    const t = await setup();
    await t.join('Léa');
    await t.tdc.deal(t.rt);
    expect(await t.cards.cancel(t.rt, cardsChoice('tdc'))).toBeNull();
    expect(t.seats()).toEqual(['Léa', '-', '-', '-']);
  });

  it.each([
    ['in Partie', (t: Awaited<ReturnType<typeof setup>>) => t.settings.players(t.rt, HOST, 'tdc', 4)],
    ['with the activity (« Trou du cul à 4 »)', (t: Awaited<ReturnType<typeof setup>>) => t.choose('tdc', 4)],
  ])('fewer seats than players %s: refused, nobody loses his seat', async (_, ask) => {
    const t = await setup();
    await t.choose('tdc', 5);
    for (const n of ['Léa', 'Malo', 'Zoé', 'Ana', 'Hugo']) await t.join(n);
    expect(t.cards.refuse(t.rt, cardsChoice('tdc', 4))).toBe('5 joueurs sont assis : pas moins de 5 places.');
    expect(t.cards.refuse(t.rt, cardsChoice('tdc', 5))).toBeNull();
    expect(t.cards.refuse(t.rt, cardsChoice('holdem', 2))).toBeNull(); // another game: its table set anew
    if (_ === 'in Partie') await expect(ask(t)).rejects.toThrow(UserError);
    else await ask(t); // a vote accepted later: the table keeps enough seats (prepare)
    expect(t.seats()).toEqual(['Léa', 'Malo', 'Zoé', 'Ana', 'Hugo']);
    expect(t.rt.slots.cards.settings.tdc).toBe(5);
    expect(t.unflagged()).toEqual([]);
  });

  it('players seated since the host chose fewer seats during a deal: the table keeps enough, said', async () => {
    const t = await setup();
    await t.choose('tdc', 5);
    for (const n of ['Léa', 'Malo', 'Zoé', 'Ana']) await t.join(n);
    await t.tdc.deal(t.rt);
    await t.settings.players(t.rt, HOST, 'tdc', 4); // 4 players: allowed, from the next round
    await t.join('Hugo'); // in the middle of the deal: the robot's seat 5
    t.rt.slots.tdc!.turn = null; // the round over
    await t.table.prepare(t.rt, 'tdc');
    expect(t.seats()).toEqual(['Léa', 'Malo', 'Zoé', 'Ana', 'Hugo']);
    expect(t.rt.slots.cards.settings.tdc).toBe(5);
    expect(t.lines().at(-1)).toBe('La table garde 5 places : 5 joueurs y sont assis.');
    expect(t.unflagged()).toEqual([]);
  });

  it('another game: each one takes a seat again in the order they come', async () => {
    const t = await setup();
    for (const n of ['Léa', 'Malo']) await t.join(n);
    await t.choose('coinche');
    expect(t.lines()).toContain(SEATS_FREED.game);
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
