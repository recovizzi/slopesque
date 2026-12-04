// The robots' names at the table (openspec: add-decks-app, card-games « Les noms des robots »): drawn from the host's
// set, none twice, from the next round — a new deal at the Tarot, a new game at the Hold'em (its next hand keeps them)
// —; a set gone (its creator left, deleted) brings Slopesque's names back at the next round. The real table and its
// games, TableLook over spies of the decks' services (no database).
import { Test } from '@nestjs/testing';
import { BotNames } from '@slopesque/engines';
import type { LookChoice, RoomDeckView } from '@slopesque/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TableLook } from '../../src/activities/cards/look.service.js';
import { CardsTable } from '../../src/activities/cards/table.service.js';
import { DecksService } from '../../src/decks/decks.service.js';
import { RoomDecks } from '../../src/decks/room-decks.service.js';
import { RoomRegistry } from '../../src/rooms/room-registry.js';
import { cardTable, seeded } from './fixture.js';

const PIRATES = ['Barbe-Noire', 'Jack', 'Morgan', 'Anne', 'Kidd', 'Drake', 'Flint', 'Silver', 'Read', 'Teach'];
const MOUSSES = ['Mousse', 'Vigie', 'Coq', 'Bosco', 'Gabier', 'Timonier', 'Cambusier', 'Calfat', 'Novice', 'Pilote'];
const set = (id: string, names: string[]): RoomDeckView => ({
  id,
  kind: 'bots',
  name: id,
  owner: 'u-lea',
  edge: true,
  mirror: false,
  cards: {},
  names,
  updatedAt: 0,
});

async function setup() {
  const t = await cardTable();
  const sets = new Map<string, RoomDeckView>([
    ['pirates', set('pirates', PIRATES)],
    ['mousses', set('mousses', MOUSSES)],
  ]);
  const roomDecks = {
    onLeft: vi.fn(),
    resolve: vi.fn(async (_room: unknown, kind: string, id: string | null) =>
      id && kind === 'bots' ? (sets.get(id) ?? null) : null,
    ),
  };
  const looks = await Test.createTestingModule({
    providers: [
      TableLook,
      { provide: CardsTable, useValue: t.table },
      { provide: RoomRegistry, useValue: t.registry },
      { provide: DecksService, useValue: { onGone: vi.fn() } },
      { provide: RoomDecks, useValue: roomDecks },
    ],
  }).compile();
  const look = looks.get(TableLook);
  look.onModuleInit(); // the snapshot at each deal (not looks.init(): the table is already initialised)
  const robots = () => t.rt.slots.cards.seats.filter(s => !s.user).map(s => s.bot);
  const choose = (id: string | null) => void (t.rt.slots.cards.settings.look = { trumps: null, back: null, bots: id });
  return { ...t, look, sets, robots, choose };
}

describe('the robots’ names', () => {
  beforeEach(() => {
    vi.useFakeTimers(); // the robots never play: the deals stay where the test puts them
    seeded(9);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('Tarot: the host’s set from the next deal, none twice; kept deal after deal while the set holds', async () => {
    const t = await setup();
    t.table.prepare(t.rt, 'tarot');
    expect(t.robots().every(n => (BotNames.DEFAULTS as readonly string[]).includes(n))).toBe(true);
    t.choose('pirates');
    expect(t.robots().every(n => (BotNames.DEFAULTS as readonly string[]).includes(n))).toBe(true); // not yet
    await t.tarot.deal(t.rt);
    const first = t.robots();
    expect(first).toHaveLength(4);
    expect(first.every(n => PIRATES.includes(n))).toBe(true);
    expect(new Set(first).size).toBe(4);
    expect(t.rt.slots.cards.look.bots?.id).toBe('pirates');
    // the voice says the deal's seats with their new names
    expect(t.voice.say.mock.calls.at(-1)?.[1]).toContain(first[0]);

    t.rt.slots.tarot!.phase = 'done';
    await t.tarot.deal(t.rt);
    expect(t.robots()).toEqual(first); // the same set: the same names
    await t.module.close();
  });

  it('a set gone (its creator left, deleted): Slopesque’s names at the next deal, the host’s choice back to null', async () => {
    const t = await setup();
    t.choose('pirates');
    await t.tarot.deal(t.rt);
    expect(t.robots().every(n => PIRATES.includes(n))).toBe(true);
    t.sets.delete('pirates');
    t.rt.slots.tarot!.phase = 'done';
    await t.tarot.deal(t.rt);
    expect(t.robots().every(n => (BotNames.DEFAULTS as readonly string[]).includes(n))).toBe(true);
    expect(t.rt.slots.cards.settings.look.bots).toBeNull();
    expect(t.registry.saveRules).toHaveBeenCalled();
    await t.module.close();
  });

  it('Hold’em: a robot keeps its name through a game (its next hands), the new set from the next game', async () => {
    const t = await setup();
    t.choose('pirates');
    await t.holdem.deal(t.rt);
    const first = t.robots();
    expect(first.every(n => PIRATES.includes(n))).toBe(true);
    expect(new Set(first).size).toBe(first.length);
    t.choose('mousses');
    await t.table.dealing(t.rt); // the next hand of the same game
    expect(t.robots()).toEqual(first);
    expect(t.rt.slots.cards.look.bots?.id).toBe('pirates');
    t.rt.slots.holdem.game!.over = true;
    await t.holdem.deal(t.rt); // a new game
    expect(t.robots().every(n => MOUSSES.includes(n))).toBe(true);
    expect(new Set(t.robots()).size).toBe(first.length);
    await t.module.close();
  });

  it('a room saved before the robots’ names: its choice read as Slopesque’s, sent whole', async () => {
    const t = await setup();
    const saved: Partial<LookChoice> = t.rt.slots.cards.settings.look;
    delete saved.bots;
    await t.look.snapshot(t.rt);
    expect(t.rt.slots.cards.settings.look).toEqual({ trumps: null, back: null, bots: null });
    expect(t.rt.slots.cards.look.bots).toBeNull();
    await t.module.close();
  });
});
