// « Réinitialiser la partie » (Scores.reset), with @nestjs/testing: host only, the ranking of the game played cleared
// for the room, its activity starts again, every member sent again, said in the chat.
import { Test } from '@nestjs/testing';
import { describe, expect, it, vi } from 'vitest';
import { Activities } from '../../src/rooms/activities.service.js';
import { RoomEvents } from '../../src/rooms/room-events.js';
import { RoomMembers } from '../../src/rooms/room-members.service.js';
import type { RoomRt } from '../../src/rooms/room-rt.js';
import { RoomVoice } from '../../src/rooms/room-voice.service.js';
import { Scores } from '../../src/rooms/scores.service.js';
import { playing, room } from './fixtures.js';

async function setup() {
  const reset = vi.fn(async (_rt: RoomRt) => {});
  const members = {
    clearScores: vi.fn(async (_room: string, _key: string) => {}),
    addScore: vi.fn(async () => {}),
    list: vi.fn(async (_rt: RoomRt) => [{ id: 'a' }, { id: 'gone' }]),
  };
  const events = { emit: vi.fn((_rt: RoomRt, _e: unknown) => {}) };
  const voice = { say: vi.fn(async (_rt: RoomRt, _t: string) => {}) };
  const module = await Test.createTestingModule({
    providers: [
      Scores,
      { provide: Activities, useValue: { of: (k: string) => (k === 'disk' ? { reset } : undefined) } },
      { provide: RoomMembers, useValue: members },
      { provide: RoomVoice, useValue: voice },
      { provide: RoomEvents, useValue: events },
    ],
  }).compile();
  return { scores: module.get(Scores), reset, members, voice, events };
}

describe('Scores', () => {
  it('reset: the game being played cleared for the room, its activity restarted, all members sent, said', async () => {
    const { scores, reset, members, voice, events } = await setup();
    const rt = playing(room({ hostId: 'h', rules: { activity: { activity: 'disk', mode: 'amphi' } } }));
    await scores.reset(rt, 'h');
    expect(members.clearScores).toHaveBeenCalledWith(rt.room.id, 'disk');
    expect(reset).toHaveBeenCalledWith(rt);
    expect(events.emit.mock.calls.map(c => c[1])).toEqual([
      { type: 'member', member: { id: 'a' } },
      { type: 'member', member: { id: 'gone' } },
    ]);
    expect(voice.say.mock.calls[0]![1]).toMatch(/est remis à zéro \(le palmarès est gardé\)\.$/);
  });

  it('reset: host only, and only for a game with a ranking', async () => {
    const { scores, members } = await setup();
    const rt = playing(room({ hostId: 'h', rules: { activity: { activity: 'disk', mode: 'amphi' } } }));
    await expect(scores.reset(rt, 'b')).rejects.toThrow("Seul l'hôte peut faire ça.");
    const chat = playing(room({ hostId: 'h' }));
    await expect(scores.reset(chat, 'h')).rejects.toThrow("Cette activité n'a pas de classement.");
    expect(members.clearScores).not.toHaveBeenCalled();
  });

  it('add: delegated to the member rows', async () => {
    const { scores, members } = await setup();
    const rt = playing();
    await scores.add(rt, 'a', 'disk', 3);
    expect(members.addScore).toHaveBeenCalledWith(rt.room.id, 'a', 'disk', 3);
  });
});
