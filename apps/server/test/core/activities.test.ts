// The activities found by Nest's discovery (Activities), with @nestjs/testing: a provider marked @RoomActivity() is
// listed (in the protocol's order), two playing the same key are refused, a marked provider that isn't one too; who
// takes part in the activity played now (« @activity »): its own answer, else the members present; a choice that would
// change nothing.
import { Injectable } from '@nestjs/common';
import { DiscoveryModule } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { describe, expect, it } from 'vitest';
import type { ActivityChoice } from '@slopesque/shared';
import { Activities } from '../../src/rooms/activities.service.js';
import { RoomActivity, type Activity } from '../../src/rooms/activity.js';
import { RoomRegistry } from '../../src/rooms/room-registry.js';
import { playing, room } from './fixtures.js';

@RoomActivity()
@Injectable()
class FakeWheel implements Activity {
  readonly key = 'wheel';
  label() {
    return 'Roulette';
  }
  view() {
    return {};
  }
}

@RoomActivity()
@Injectable()
class FakeDisk implements Activity {
  readonly key = 'disk';
  label(c: ActivityChoice) {
    return c.activity === 'disk' ? 'Demi-disque' : '?';
  }
  ready() {
    return false;
  }
  view() {
    return {};
  }
}

@RoomActivity()
@Injectable()
class OtherDisk implements Activity {
  readonly key = 'disk';
  label() {
    return 'Autre';
  }
  view() {
    return {};
  }
}

@RoomActivity()
@Injectable()
class FakeCards implements Activity {
  readonly key = 'cards';
  label() {
    return 'Cartes';
  }
  view() {
    return {};
  }
  participants() {
    return ['seated'];
  }
  played() {
    return { seats: { tdc: 4, tarot: 5, holdem: 6, coinche: 4 } };
  }
}

@RoomActivity()
@Injectable()
class NotAnActivity {}

/** The room's present members, as the registry says them. */
const registry = { provide: RoomRegistry, useValue: { connected: () => ['here-1', 'here-2'] } };
const at = (activity: string) => playing(room({ rules: { activity: { activity } as ActivityChoice } }));

async function activities(...found: (new () => object)[]) {
  const module = await Test.createTestingModule({
    imports: [DiscoveryModule],
    providers: [Activities, registry, ...found],
  }).compile();
  module.useLogger(false);
  await module.init();
  return module.get(Activities);
}

describe('Activities', () => {
  it("lists the providers marked @RoomActivity(), in the protocol's order", async () => {
    const list = await activities(FakeWheel, FakeDisk);
    expect(list.all().map(a => a.key)).toEqual(['disk', 'wheel']);
    expect(list.of('wheel')).toBeInstanceOf(FakeWheel);
    expect(list.of('chat')).toBeUndefined();
    expect(list.label({ activity: 'disk', mode: null })).toBe('Demi-disque');
    expect(list.label({ activity: 'chat' })).toBe('chat');
    expect(list.ready({ activity: 'disk', mode: null })).toBe(false);
  });

  it('says who takes part in the activity played now: its own answer, else the members present', async () => {
    const list = await activities(FakeCards, FakeDisk);
    expect(list.participants(at('cards'))).toEqual(['seated']);
    expect(list.participants(at('disk'))).toEqual(['here-1', 'here-2']);
    expect(list.participants(playing())).toEqual(['here-1', 'here-2']); // the chat
  });

  it('says a choice that would change nothing, with what is played (update-chat-commands, decision 9)', async () => {
    const list = await activities(FakeCards, FakeWheel),
      tarot = playing(room({ rules: { activity: { activity: 'cards', cardGame: 'tarot', playerCount: null } } }));
    expect(list.unchanged(tarot, { activity: 'cards', cardGame: 'tarot', playerCount: 5 })).toBe('Cartes');
    expect(list.unchanged(tarot, { activity: 'cards', cardGame: 'tarot', playerCount: null })).toBe('Cartes');
    expect(list.unchanged(tarot, { activity: 'cards', cardGame: 'tarot', playerCount: 4 })).toBeNull();
    expect(list.unchanged(tarot, { activity: 'wheel' })).toBeNull();
    expect(list.unchanged(at('wheel'), { activity: 'wheel' })).toBe('Roulette');
  });

  it('refuses two activities playing the same key', async () => {
    await expect(activities(FakeDisk, OtherDisk)).rejects.toThrow('Two activities play « disk ».');
  });

  it('refuses a marked provider that is not an Activity', async () => {
    await expect(activities(NotAnActivity)).rejects.toThrow('NotAnActivity is marked as an Activity but is not one');
  });

  it('says it when asked before the modules are initialised', async () => {
    const module = await Test.createTestingModule({
      imports: [DiscoveryModule],
      providers: [Activities, registry],
    }).compile();
    expect(() => module.get(Activities).all()).toThrow('onModuleInit');
  });
});
