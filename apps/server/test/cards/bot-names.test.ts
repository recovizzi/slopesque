// The robots' names and the cards' look at the table (openspec: add-decks-app, card-games « Apparence des cartes à la
// table », « Les noms des robots »): drawn from the host's set, none twice; a choice, a chosen set changed or gone (its
// creator left, deleted) shown at once while no deal is being played, else from the next deal — the next hand at the
// Hold'em —, as the trumps and the back. The real table and its games, TableLook over spies of the decks' services (no
// database).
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
const HOST = 'u-host';
const DEFAULTS = BotNames.DEFAULTS as readonly string[];
const set = (id: string, names: string[]): RoomDeckView => ({
  id,
  kind: 'bots',
  name: id,
  owner: 'u-lea',
  bordered: true,
  mirrored: false,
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
    resolveAll: vi.fn(async (_room: unknown, choice: Record<string, string | null>) => ({
      trumps: null,
      back: null,
      bots: (choice.bots && sets.get(choice.bots)) || null,
    })),
  };
  const changed: ((id: string) => Promise<void>)[] = [];
  const looks = await Test.createTestingModule({
    providers: [
      TableLook,
      { provide: CardsTable, useValue: t.table },
      { provide: RoomRegistry, useValue: t.registry },
      {
        provide: DecksService,
        useValue: { onGone: vi.fn(), onChanged: (f: (id: string) => Promise<void>) => changed.push(f) },
      },
      { provide: RoomDecks, useValue: roomDecks },
    ],
  }).compile();
  const look = looks.get(TableLook);
  look.onModuleInit(); // the snapshot at each deal (not looks.init(): the table is already initialised)
  const robots = () => t.rt.slots.cards.seats.filter(s => !s.player).map(s => s.bot);
  const choose = (id: string | null) => void (t.rt.slots.cards.settings.look = { trumps: null, back: null, bots: id });
  /** The host picks a set in Partie (cards:set-look). */
  const pick = (id: string | null) => look.choose(t.rt, HOST, 'bots', id);
  /** Its creator changes a set's names (deck:set-names). */
  const edit = async (id: string, names: string[]) => {
    sets.set(id, set(id, names));
    for (const f of changed) await f(id);
  };
  t.registry.all.mockReturnValue([t.rt]);
  t.rt.room = { ...t.rt.room, hostId: HOST };
  return { ...t, look, sets, robots, choose, pick, edit };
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
    t.table.seating.prepare(t.rt, 'tarot');
    expect(t.robots().every(n => DEFAULTS.includes(n))).toBe(true);
    t.choose('pirates'); // the setting alone (no cards:set-look): from the deal
    expect(t.robots().every(n => DEFAULTS.includes(n))).toBe(true);
    await t.table.deal(t.rt, 'tarot');
    const first = t.robots();
    expect(first).toHaveLength(4);
    expect(first.every(n => PIRATES.includes(n))).toBe(true);
    expect(new Set(first).size).toBe(4);
    expect(t.rt.slots.cards.look.bots?.id).toBe('pirates');
    // the voice says the deal's seats with their new names
    expect(t.voice.say.mock.calls.at(-1)?.[1]).toContain(first[0]);

    t.rt.slots.tarot!.phase = 'done';
    await t.table.deal(t.rt, 'tarot');
    expect(t.robots()).toEqual(first); // the same set: the same names
    await t.module.close();
  });

  it('a set gone (its creator left, deleted): Slopesque’s names at the next deal, the host’s choice back to null', async () => {
    const t = await setup();
    t.choose('pirates');
    await t.table.deal(t.rt, 'tarot');
    expect(t.robots().every(n => PIRATES.includes(n))).toBe(true);
    t.sets.delete('pirates');
    t.rt.slots.tarot!.phase = 'done';
    await t.table.deal(t.rt, 'tarot');
    expect(t.robots().every(n => DEFAULTS.includes(n))).toBe(true);
    expect(t.rt.slots.cards.settings.look.bots).toBeNull();
    expect(t.registry.saveRules).toHaveBeenCalled();
    await t.module.close();
  });

  it('Hold’em: a robot keeps its name through a hand, the new set from the next hand', async () => {
    const t = await setup();
    t.choose('pirates');
    await t.table.deal(t.rt, 'holdem');
    const first = t.robots();
    expect(first.every(n => PIRATES.includes(n))).toBe(true);
    expect(new Set(first).size).toBe(first.length);
    await t.pick('mousses'); // during the hand: not yet
    expect(t.robots()).toEqual(first);
    expect(t.rt.slots.cards.look.bots?.id).toBe('pirates');
    await t.table.dealing(t.rt); // the next hand of the same game
    expect(t.robots().every(n => MOUSSES.includes(n))).toBe(true);
    expect(new Set(t.robots()).size).toBe(first.length);
    await t.module.close();
  });

  it('before the first deal: the host’s choice and its creator’s changes at once, none during the deal', async () => {
    const t = await setup();
    await t.table.seating.prepare(t.rt, 'tarot');
    t.events.emitEach.mockClear();
    await t.pick('pirates');
    expect(t.robots()).toHaveLength(4);
    expect(t.robots().every(n => PIRATES.includes(n))).toBe(true); // at once
    expect(t.rt.slots.cards.look.bots?.id).toBe('pirates');
    expect(t.events.emitEach).toHaveBeenCalled(); // shown
    await t.edit('pirates', MOUSSES); // Léa renames her set's robots
    expect(t.robots().every(n => MOUSSES.includes(n))).toBe(true);
    await t.edit('other', PIRATES); // a set the room doesn't show: nothing
    expect(t.robots().every(n => MOUSSES.includes(n))).toBe(true);

    await t.table.deal(t.rt, 'tarot'); // dealt: frozen until the next deal
    const dealtNames = t.robots();
    await t.pick(null);
    await t.edit('pirates', PIRATES);
    expect(t.robots()).toEqual(dealtNames);
    expect(t.rt.slots.cards.look.bots?.id).toBe('pirates');
    t.rt.slots.tarot!.phase = 'done';
    await t.table.deal(t.rt, 'tarot');
    expect(t.robots().every(n => DEFAULTS.includes(n))).toBe(true); // Classique, chosen during the deal
    await t.module.close();
  });

  it('a deal over, its results shown: the host’s choice and its creator’s changes only at the next deal', async () => {
    const t = await setup();
    await t.table.deal(t.rt, 'tarot');
    const dealtNames = t.robots();
    t.rt.slots.tarot!.phase = 'done'; // over: its results on the table
    expect(t.table.dealt(t.rt)).toBe(true);
    await t.pick('pirates');
    expect(t.robots()).toEqual(dealtNames); // the results keep the deal's robots
    expect(t.rt.slots.cards.look.bots).toBeNull();
    await t.edit('pirates', MOUSSES);
    expect(t.robots()).toEqual(dealtNames);
    await t.table.deal(t.rt, 'tarot'); // the next deal: the host's choice as it is now
    expect(t.robots().every(n => MOUSSES.includes(n))).toBe(true);
    expect(t.rt.slots.cards.look.bots?.id).toBe('pirates');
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
