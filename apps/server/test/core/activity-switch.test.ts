// The switch between activities (ActivitySwitch), with @nestjs/testing: a round cancelled and said, nobody a player
// any more (openspec: fix-seating-order), then the choice, the rules saved (one write: the activity and its new
// session), the event, then the activity chosen; the host switches at once, another player proposes a vote; a choice
// its activity refuses (fewer seats than players) is refused before either.
import { Test } from '@nestjs/testing';
import { describe, expect, it, vi } from 'vitest';
import type { ActivityChoice } from '@slopesque/shared';
import { Activities } from '../../src/rooms/activities.service.js';
import { ActivitySwitch } from '../../src/rooms/activity-switch.service.js';
import { RoomEvents } from '../../src/rooms/room-events.js';
import { RoomMembers } from '../../src/rooms/room-members.service.js';
import { RoomRegistry } from '../../src/rooms/room-registry.js';
import type { RoomRt } from '../../src/rooms/room-rt.js';
import type { RoomRules } from '../../src/rooms/saved-rules.js';
import { RoomVoice } from '../../src/rooms/room-voice.service.js';
import { Votes } from '../../src/rooms/votes.service.js';
import { account, playing, room } from './fixtures.js';

const wheel: ActivityChoice = { activity: 'wheel' };

async function setup(over: { ready?: boolean; refused?: string } = {}) {
  const order: string[] = [];
  const mk = (key: string, lost: string | null) => ({
    key,
    cancel: vi.fn(async () => {
      order.push(`cancel:${key}`);
      return lost;
    }),
    choose: vi.fn(async () => void order.push(`choose:${key}`)),
    chosen: vi.fn(async () => void order.push(`chosen:${key}`)),
  });
  const list = [mk('disk', 'le tour du Demi-disque'), mk('cards', 'la manche'), mk('chat', null)];
  const activities = {
    all: () => list,
    ready: () => over.ready ?? true,
    label: (c: ActivityChoice) => c.activity,
    same: (a: ActivityChoice, b: ActivityChoice) => a.activity === b.activity,
    refused: () => over.refused ?? null,
    unchanged: (rt: RoomRt, c: ActivityChoice) =>
      (rt.room.rules.activity?.activity ?? 'chat') === c.activity ? c.activity : null,
  };
  const registry = {
    saveRules: vi.fn(async (rt: RoomRt, changed: Partial<RoomRules>) => {
      rt.room = { ...rt.room, rules: { ...rt.room.rules, ...changed } };
      order.push(`save:${Object.keys(changed).join('+')}`);
    }),
  };
  const events = { emit: vi.fn(() => void order.push('event')) };
  const voice = { say: vi.fn(async (_rt: RoomRt, text: string) => void order.push(`say:${text}`)) };
  const votes = { on: vi.fn(), launch: vi.fn(async () => {}) };
  const members = { clearPlaying: vi.fn(async () => void order.push('clear-playing')) };
  const module = await Test.createTestingModule({
    providers: [
      ActivitySwitch,
      { provide: Activities, useValue: activities },
      { provide: RoomRegistry, useValue: registry },
      { provide: RoomEvents, useValue: events },
      { provide: RoomVoice, useValue: voice },
      { provide: Votes, useValue: votes },
      { provide: RoomMembers, useValue: members },
    ],
  }).compile();
  return { sw: module.get(ActivitySwitch), order, registry, voice, votes };
}

describe('ActivitySwitch', () => {
  it('cancels the rounds (said), chooses, saves the rules once, says it, then chosen — in this order', async () => {
    const { sw, order, registry } = await setup();
    const rt = playing(room({ rules: { scope: 4 } }));
    await sw.to(rt, wheel);
    expect(order).toEqual([
      'cancel:disk',
      'cancel:cards',
      'cancel:chat',
      "say:Changement d'activité : le tour du Demi-disque et la manche en cours sont annulés.",
      'clear-playing',
      'choose:disk',
      'choose:cards',
      'choose:chat',
      'save:activity+scope',
      'event',
      'chosen:disk',
      'chosen:cards',
      'chosen:chat',
    ]);
    expect(rt.room.rules).toMatchObject({ activity: wheel, scope: 5 });
    expect(registry.saveRules).toHaveBeenCalledOnce();
  });

  it('a round started from elsewhere (enter): the switch keeps its players', async () => {
    const { sw, order } = await setup();
    const rt = playing(room({ rules: { scope: 1 } }));
    await sw.enter(rt, wheel);
    expect(order).toContain('cancel:cards');
    expect(order).not.toContain('clear-playing');
    expect(rt.room.rules.activity).toEqual(wheel);
  });

  it('the same session: nothing cancelled, a new session all the same', async () => {
    const { sw, order, voice } = await setup();
    const rt = playing(room({ rules: { activity: wheel, scope: 1 } }));
    await sw.to(rt, wheel);
    expect(order.some(o => o.startsWith('cancel'))).toBe(false);
    expect(order).not.toContain('clear-playing'); // another format: the players stay players
    expect(voice.say).not.toHaveBeenCalled();
    expect(rt.room.rules.scope).toBe(2);
  });

  it('the host switches at once and it is said; a player proposes a vote; a format not ready is refused', async () => {
    const host = account('Hugo'),
      bob = account('Bob');
    const { sw, voice, votes, order } = await setup();
    const rt = playing(room({ hostId: host.id }));
    expect(await sw.choose(rt, host, wheel)).toBe('applied');
    expect(voice.say).toHaveBeenLastCalledWith(rt, 'Hugo passe à wheel.', true);
    expect(order.at(-1)).toBe('say:Hugo passe à wheel.');
    expect(await sw.choose(rt, bob, { activity: 'disk', mode: null })).toBe('vote');
    expect(votes.launch).toHaveBeenCalledWith(rt, expect.objectContaining({ kind: 'activity', by: bob.id }));
    const closed = await setup({ ready: false });
    await expect(closed.sw.choose(rt, host, wheel)).rejects.toThrow('Cette activité arrive bientôt.');
    // the activity played, in the same format: refused, for the host as for a vote (update-chat-commands, decision 9)
    await expect(sw.choose(rt, host, wheel)).rejects.toThrow('Déjà en cours : wheel.');
    await expect(sw.choose(rt, bob, wheel)).rejects.toThrow('Déjà en cours : wheel.');
  });

  it('a choice its activity refuses (fewer seats than players): refused for the host as for a vote', async () => {
    const host = account('Hugo'),
      bob = account('Bob');
    const { sw, votes, order } = await setup({ refused: '5 joueurs sont assis : pas moins de 5 places.' });
    const rt = playing(room({ hostId: host.id }));
    await expect(sw.choose(rt, host, wheel)).rejects.toThrow('5 joueurs sont assis : pas moins de 5 places.');
    await expect(sw.choose(rt, bob, wheel)).rejects.toThrow('5 joueurs sont assis');
    expect(votes.launch).not.toHaveBeenCalled();
    expect(order).toEqual([]);
  });

  it('an accepted activity vote switches', async () => {
    const { sw, votes, registry } = await setup();
    sw.onModuleInit();
    const [kind, outcome] = votes.on.mock.calls[0]! as [
      string,
      (rt: RoomRt, v: { choice?: ActivityChoice }) => Promise<void>,
    ];
    expect(kind).toBe('activity');
    const rt = playing();
    await outcome(rt, { choice: wheel });
    expect(rt.room.rules.activity).toEqual(wheel);
    expect(registry.saveRules).toHaveBeenCalled();
  });
});
