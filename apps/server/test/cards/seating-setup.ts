// The Cartes activity over the fixture's card table, for the seating tests (seating.test.ts, waiting.test.ts): players
// by name taking and leaving seats, the host's choices, who sits where, the chat's lines.
import { Test } from '@nestjs/testing';
import { cardsChoice, type CardGameKey } from '@slopesque/shared';
import { vi } from 'vitest';
import type { Account } from '../../src/accounts/accounts.service.js';
import { CardsActivity } from '../../src/activities/cards/cards.activity.js';
import { CardsSettings } from '../../src/activities/cards/settings.service.js';
import { TableLook } from '../../src/activities/cards/look.service.js';
import { CardsTable } from '../../src/activities/cards/table.service.js';
import { RoomMembers } from '../../src/rooms/room-members.service.js';
import { RoomRegistry } from '../../src/rooms/room-registry.js';
import { RoomVoice } from '../../src/rooms/room-voice.service.js';
import { Votes } from '../../src/rooms/votes.service.js';
import { account } from '../core/fixtures.js';
import { cardTable } from './fixture.js';

export const people = Object.fromEntries(
  ['Léa', 'Malo', 'Zoé', 'Ana', 'Hugo', 'Kim', 'Noé'].map(n => [n, account(n)]),
) as Record<string, Account>;
const nameOf = new Map(Object.values(people).map(a => [a.id, a.name]));

/** The table (the fixture's), the Cartes activity over it (taking and leaving seats), who sits where. */
export const HOST = 'u-host';

export async function setup() {
  const t = await cardTable();
  t.members.nameOf = async (_rt, id) => nameOf.get(id) ?? id;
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
  const seats = () => t.rt.slots.cards.seats.map(s => (s.player ? nameOf.get(s.player) : null) ?? '-');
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
