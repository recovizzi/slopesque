// The game of a room's table (openspec: update-chat-commands, « Cartes » sans jeu): kept with the room when it changes,
// read back when the room is loaded — the activity kept when it is Cartes, else the game last played, else the Trou du
// cul — so that « Cartes » chosen without a game (the host's « Activité » list) resumes it, even after a restart.
import 'reflect-metadata';
import { Test } from '@nestjs/testing';
import type { ActivityChoice } from '@slopesque/shared';
import { describe, expect, it, vi } from 'vitest';
import { CardsActivity } from '../../src/activities/cards/cards.activity.js';
import { TableLook } from '../../src/activities/cards/look.service.js';
import { CardsTable } from '../../src/activities/cards/table.service.js';
import { RoomMembers } from '../../src/rooms/room-members.service.js';
import { RoomRegistry } from '../../src/rooms/room-registry.js';
import type { RoomRt } from '../../src/rooms/room-rt.js';
import type { RoomRules } from '../../src/rooms/saved-rules.js';
import { RoomVoice } from '../../src/rooms/room-voice.service.js';
import { Votes } from '../../src/rooms/votes.service.js';
import { playing, room } from '../core/fixtures.js';
import { cardTable } from './fixture.js';

describe("the table's game when a room is loaded", () => {
  const loaded = async (rules: Record<string, unknown>) => {
    const t = await cardTable(),
      rt = playing(room({ rules }));
    t.table.init(rt);
    await t.module.close();
    return rt.slots.cards.game;
  };
  const holdem: ActivityChoice = { activity: 'cards', cardGame: 'holdem', playerCount: null };

  it.each([
    ['a new room: the Trou du cul', {}, 'tdc'],
    ["the Cartes kept: the activity's game (it showed the Trou du cul)", { activity: holdem }, 'holdem'],
    ['another activity: the game last played', { activity: { activity: 'wheel' }, cardGame: 'coinche' }, 'coinche'],
    ['the activity wins over an older game', { activity: holdem, cardGame: 'coinche' }, 'holdem'],
    ['an unknown game kept: the Trou du cul', { activity: { activity: 'wheel' }, cardGame: 'bridge' }, 'tdc'],
    ['not a game: the Trou du cul', { cardGame: 4 }, 'tdc'],
  ])('%s', async (_, rules, game) => {
    expect(await loaded(rules)).toBe(game);
  });
});

describe('the game chosen, kept with the room', () => {
  async function setup(rules: RoomRules) {
    const saveRules = vi.fn(async (rt: RoomRt, changed: Partial<RoomRules>) => {
      rt.room = { ...rt.room, rules: { ...rt.room.rules, ...changed } };
    });
    const table = {
      find: vi.fn(() => undefined),
      seating: { prepare: vi.fn(), seated: vi.fn(() => []) },
      saveSettings: vi.fn(),
      inRound: vi.fn(() => false),
    };
    const module = await Test.createTestingModule({
      providers: [
        CardsActivity,
        { provide: RoomRegistry, useValue: { saveRules } },
        { provide: RoomVoice, useValue: { say: vi.fn() } },
        { provide: RoomMembers, useValue: {} },
        { provide: CardsTable, useValue: table },
        { provide: Votes, useValue: { on: vi.fn() } },
        { provide: TableLook, useValue: { snapshot: vi.fn(async () => {}) } },
      ],
    }).compile();
    const rt = playing(room({ rules }));
    rt.slots.cards = { settings: { tdc: 4, tarot: 4, holdem: 6, coinche: 4 } } as RoomRt['slots']['cards'];
    return { cards: module.get(CardsActivity), saveRules, table, rt };
  }

  it('another game: its table prepared, the game saved', async () => {
    const t = await setup({ cardGame: 'tdc' });
    await t.cards.choose(t.rt, { activity: 'cards', cardGame: 'coinche', playerCount: null });
    expect(t.table.seating.prepare).toHaveBeenCalledWith(t.rt, 'coinche');
    expect(t.saveRules).toHaveBeenCalledWith(t.rt, { cardGame: 'coinche' });
    expect(t.rt.room.rules.cardGame).toBe('coinche');
  });

  it('the same game: nothing written', async () => {
    const t = await setup({ cardGame: 'tarot' });
    await t.cards.choose(t.rt, { activity: 'cards', cardGame: 'tarot', playerCount: 5 });
    expect(t.saveRules).not.toHaveBeenCalled();
  });

  it("the number of players chosen with the game: kept as the host's « Joueurs » (update-chat-commands, decision 8)", async () => {
    const t = await setup({ cardGame: 'tdc' });
    await t.cards.choose(t.rt, { activity: 'cards', cardGame: 'holdem', playerCount: 3 });
    expect(t.table.saveSettings).toHaveBeenCalledWith(t.rt, { holdem: 3 });
    t.table.saveSettings.mockClear();
    await t.cards.choose(t.rt, { activity: 'cards', cardGame: 'tarot', playerCount: null }); // the table's
    await t.cards.choose(t.rt, { activity: 'cards', cardGame: 'tdc', playerCount: 4 }); // already 4
    expect(t.table.saveSettings).not.toHaveBeenCalled();
    expect(t.cards.label({ activity: 'cards', cardGame: 'tdc', playerCount: 6 })).toBe('Trou du cul à 6');
    expect(t.cards.played(t.rt)).toEqual({ seats: { tdc: 4, tarot: 4, holdem: 6, coinche: 4 } });
  });

  it('another activity: the game kept as it was', async () => {
    const t = await setup({ cardGame: 'holdem' });
    await t.cards.choose(t.rt, { activity: 'wheel' });
    expect(t.table.seating.prepare).not.toHaveBeenCalled();
    expect(t.saveRules).not.toHaveBeenCalled();
  });
});
