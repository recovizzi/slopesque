// The host's role (RoomHost) and the social credit (SocialCredit), with @nestjs/testing: their rules and their lines in
// the chat, the database mocked.
import { Test } from '@nestjs/testing';
import { describe, expect, it, vi } from 'vitest';
import type { MemberView } from '@slopesque/shared';
import { ChatService } from '../../src/chat/chat.service.js';
import { RoomEvents } from '../../src/rooms/room-events.js';
import { hostStays, RoomHost } from '../../src/rooms/room-host.service.js';
import { RoomMembers } from '../../src/rooms/room-members.service.js';
import type { RoomRt } from '../../src/rooms/room-rt.js';
import { RoomsService } from '../../src/rooms/rooms.service.js';
import { RoomVoice } from '../../src/rooms/room-voice.service.js';
import { SocialCredit } from '../../src/rooms/social-credit.service.js';
import { account, playing, room } from './fixtures.js';

const member = (id: string, name: string, over: Partial<MemberView> = {}): MemberView => ({
  id,
  name,
  hue: 0,
  photo: null,
  presence: 'here',
  awaySince: null,
  playing: false,
  scores: {},
  credit: 0,
  joinedAt: 0,
  ...over,
});

async function setup(list: MemberView[], inRoom = true) {
  const events = { emit: vi.fn() },
    voice = { say: vi.fn(async (_rt: RoomRt, _t: string, _g?: boolean) => {}) };
  const chat = { sendCredit: vi.fn(async (_room: string, data: object) => ({ id: 1, kind: 'credit', data })) };
  const members = {
    list: vi.fn(async (_rt: RoomRt, only?: string) => list.filter(m => !only || m.id === only)),
    emit: vi.fn(async () => {}),
    addCredit: vi.fn(async (_room: string, _to: string, _delta: number) => inRoom),
  };
  const rows = { setHost: vi.fn(async (_id: string, _host: string) => {}) };
  const module = await Test.createTestingModule({
    providers: [
      RoomHost,
      SocialCredit,
      { provide: RoomsService, useValue: rows },
      { provide: RoomEvents, useValue: events },
      { provide: RoomMembers, useValue: members },
      { provide: RoomVoice, useValue: voice },
      { provide: ChatService, useValue: chat },
    ],
  }).compile();
  return { host: module.get(RoomHost), credit: module.get(SocialCredit), rows, events, voice, chat, members };
}

describe('RoomHost', () => {
  it('gives the role, said in the chat; only the host may', async () => {
    const rt = playing(room({ hostId: 'h' }));
    const { host, events, voice, rows } = await setup([member('h', 'Hugo'), member('b', 'Bob')]);
    await expect(host.give(rt, 'b', 'h')).rejects.toThrow("Seul l'hôte peut donner son rôle.");
    await expect(host.give(rt, 'h', 'x')).rejects.toThrow("Ce joueur n'est pas dans le salon.");
    await host.give(rt, 'h', 'b');
    expect(rt.room.hostId).toBe('b');
    expect(rows.setHost).toHaveBeenCalledWith(rt.room.id, 'b');
    expect(events.emit).toHaveBeenCalledWith(rt, { type: 'host', hostId: 'b' });
    expect(voice.say).toHaveBeenCalledWith(rt, "Bob devient l'hôte.", true);
  });

  it('/hote: the role at once from a host away for 5 min or more, said in the chat', async () => {
    const ana = account('Ana'),
      rt = playing(room({ hostId: 'h' }));
    const awaySince = Date.now() - 6 * 60_000;
    const gone = await setup([member('h', 'Hugo', { presence: 'gone', awaySince })]);
    expect(await gone.host.ask(rt, ana)).toBe('taken');
    expect(rt.room.hostId).toBe(ana.id);
    expect(gone.events.emit).toHaveBeenCalledWith(rt, { type: 'host', hostId: ana.id });
    expect(gone.voice.say).toHaveBeenCalledWith(rt, "Ana a pris la place d'hôte du salon.", true);
    expect(gone.voice.say).toHaveBeenCalledTimes(1);
    expect(await gone.host.ask(rt, ana)).toBe('already');

    // the host no longer in the room: the same
    const left = playing(room({ hostId: 'h' }));
    expect(await (await setup([])).host.ask(left, ana)).toBe('taken');
  });

  it('/hote refused, to the asker only, while the host is here or away for less than 5 min', async () => {
    const ana = account('Ana');
    for (const [hugo, error] of [
      [member('h', 'Hugo'), "L'hôte est là : tu pourras prendre sa place s'il est absent depuis 5 min."],
      [
        member('h', 'Hugo', { presence: 'away', awaySince: Date.now() - 2 * 60_000 - 30_000 }),
        "L'hôte est absent depuis 2 min : tu pourras prendre sa place dans 3 min.",
      ],
    ] as const) {
      const rt = playing(room({ hostId: 'h' })),
        { host, voice, events, rows } = await setup([hugo]);
      await expect(host.ask(rt, ana)).rejects.toThrow(error);
      expect(rt.room.hostId).toBe('h');
      expect(voice.say).not.toHaveBeenCalled();
      expect(events.emit).not.toHaveBeenCalled();
      expect(rows.setHost).not.toHaveBeenCalled();
    }
  });
});

describe('hostStays', () => {
  const now = 1_000_000_000,
    away = (ms: number) => ({ presence: 'away' as const, awaySince: now - ms });
  it('the absence as the players list writes it, the wait rounded up', () => {
    expect(hostStays({ presence: 'here', awaySince: null }, now)).toBe(
      "L'hôte est là : tu pourras prendre sa place s'il est absent depuis 5 min.",
    );
    expect(hostStays(away(2 * 60_000), now)).toBe(
      "L'hôte est absent depuis 2 min : tu pourras prendre sa place dans 3 min.",
    );
    expect(hostStays(away(10_000), now)).toBe(
      "L'hôte est absent depuis 1 min : tu pourras prendre sa place dans 5 min.",
    );
    expect(hostStays(away(4 * 60_000 + 59_000), now)).toBe(
      "L'hôte est absent depuis 4 min : tu pourras prendre sa place dans 1 min.",
    );
  });
});

describe('SocialCredit', () => {
  it('never to oneself; the line written by the ChatService, sent, then the member', async () => {
    const rt = playing();
    const { credit, chat, events, members } = await setup([]);
    await expect(credit.give(rt, 'a', 'a', 5)).rejects.toThrow('Impossible de se donner du crédit soi-même.');
    await credit.give(rt, 'a', 'b', -3);
    expect(members.addCredit).toHaveBeenCalledWith(rt.room.id, 'b', -3);
    const [roomId, data] = chat.sendCredit.mock.calls[0]!;
    expect(roomId).toBe(rt.room.id);
    expect(data).toMatchObject({ by: 'a', to: 'b', delta: -3 });
    expect(events.emit).toHaveBeenCalledWith(rt, { type: 'message', message: { id: 1, kind: 'credit', data } });
    expect(members.emit).toHaveBeenCalledWith(rt, 'b');
  });

  it('a player no longer in the room', async () => {
    const { credit } = await setup([], false);
    await expect(credit.give(playing(), 'a', 'b', 1)).rejects.toThrow("Ce joueur n'est plus dans le salon.");
  });
});
