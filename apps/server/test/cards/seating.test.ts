// Taking a seat and the order of play at the table (openspec: fix-seating-order, card-games « Ordre du jeu autour de
// la table »): a player takes his own seat first, else the first one a robot plays, in the table's order; he keeps it
// from one deal to the next; the first to speak (Tarot), the dealer (Coinche) and the leader (Trou du cul) move on by
// seat, whoever sits there — players joining in any order, leaving and coming back between deals. Fake timers drive
// the robots, a seeded random source makes the deals the same at each run.
import { Test } from '@nestjs/testing';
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
      { provide: RoomMembers, useValue: { setPlaying: vi.fn(async () => {}), nameOf: async () => '' } },
      { provide: Votes, useValue: { on: vi.fn() } },
      { provide: TableLook, useValue: { snapshot: vi.fn(async () => {}) } },
    ],
  }).compile();
  const cards = module.get(CardsActivity);
  const seats = () => t.rt.slots.cards.seats.map(s => (s.user ? nameOf.get(s.user) : null) ?? '-');
  const join = (n: string) => cards.join(t.rt, people[n]!);
  const leave = (n: string) => cards.leave(t.rt, people[n]!.id);
  return { ...t, cards, seats, join, leave };
}

describe('taking a seat', () => {
  it.each([
    ['in turn: seats 1, 2, 3', ['+Léa', '+Malo', '+Zoé'], ['Léa', 'Malo', 'Zoé', '-']],
    ['seat 1 left: the next one takes it', ['+Léa', '+Malo', '-Léa', '+Zoé'], ['Zoé', 'Malo', '-', '-']],
    [
      'seats 1 and 2 left: back in the first one',
      ['+Léa', '+Malo', '+Zoé', '-Malo', '-Léa', '+Malo'],
      ['Malo', '-', 'Zoé', '-'],
    ],
    [
      'seat 2 left, then seat 1: the first free',
      ['+Léa', '+Malo', '+Zoé', '-Malo', '-Léa', '+Ana', '+Léa'],
      ['Ana', 'Léa', 'Zoé', '-'],
    ],
    ['a full table', ['+Léa', '+Malo', '+Zoé', '+Ana', '+Hugo'], ['Léa', 'Malo', 'Zoé', 'Ana']],
  ])('before the deal, %s', async (_, steps, want) => {
    const t = await setup();
    const said: string[] = [];
    for (const s of steps) said.push(s[0] === '+' ? await t.join(s.slice(1)) : String(await t.leave(s.slice(1))));
    expect(t.seats()).toEqual(want);
    if (steps.at(-1) === '+Hugo') expect(said.at(-1)).toBe('full');
  });

  it('a room loaded while it shows the table: a seat at once, not « full »', async () => {
    const t = await setup();
    t.table.init(t.rt); // the room loaded again (a restart): no deal yet
    expect(t.rt.slots.cards.seats).toHaveLength(4);
    expect(await t.join('Léa')).toBe('ok');
    expect(t.seats()).toEqual(['Léa', '-', '-', '-']);
  });

  it('during a deal: a player who left takes his own seat back first', async () => {
    const t = await setup();
    for (const n of ['Malo', 'Léa', 'Zoé']) await t.join(n);
    await t.tdc.deal(t.rt);
    await t.leave('Léa');
    await t.leave('Malo'); // seat 1, free before Léa's seat 2
    expect(await t.join('Léa')).toBe('ok');
    expect(t.seats()).toEqual(['-', 'Léa', 'Zoé', '-']);
  });
});

describe('the first to speak moves on by seat, whoever sits there', () => {
  /** Players take seats in a different order before each deal, and leave once it is dealt (the robots play it out). */
  const orders = [['Léa', 'Malo'], ['Zoé', 'Léa', 'Malo'], ['Malo'], ['Ana', 'Zoé', 'Léa', 'Malo'], ['Hugo', 'Léa']];

  it('Tarot at 4: seat 1, 2, 3, 4, then 1 again (a deal everyone passed counts)', async () => {
    const t = await setup();
    for (const order of orders) {
      for (const n of order) await t.join(n);
      expect(t.seats().slice(0, order.length)).toEqual(order); // in the order they came, from seat 1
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
