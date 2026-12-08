// The card table and its four games with @nestjs/testing (no database, no Socket.IO): the real CardsTable (its rounds'
// lifecycle) and CardGames, the room's services they call replaced by spies; fake timers drive the robots, a seeded random source
// makes the deals and the robots' choices the same at each run.
import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { DiscoveryModule } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import type { ActivityChoice } from '@slopesque/shared';
import { vi } from 'vitest';
import { CoincheGame } from '../../src/activities/cards/coinche/coinche.service.js';
import { HoldemGame } from '../../src/activities/cards/holdem/holdem.service.js';
import { CardsTable } from '../../src/activities/cards/table.service.js';
import { TarotOptions } from '../../src/activities/cards/tarot/options.service.js';
import { TarotGame } from '../../src/activities/cards/tarot/tarot.service.js';
import { TdcGame } from '../../src/activities/cards/tdc/tdc.service.js';
import { Palmares } from '../../src/activities/palmares/palmares.service.js';
import { ENV } from '../../src/config/config.module.js';
import { ActivitySwitch } from '../../src/rooms/activity-switch.service.js';
import { RoomEvents } from '../../src/rooms/room-events.js';
import { RoomMembers } from '../../src/rooms/room-members.service.js';
import { RoomRegistry } from '../../src/rooms/room-registry.js';
import type { RoomRt } from '../../src/rooms/room-rt.js';
import { RoomVoice } from '../../src/rooms/room-voice.service.js';
import { Scores } from '../../src/rooms/scores.service.js';
import { playing, room } from '../core/fixtures.js';

/** A seeded generator (mulberry32). */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The same deals (the packs shuffled with crypto.getRandomValues) and robots' choices (Math.random) at each run. */
export function seeded(seed: number) {
  const rng = mulberry32(seed);
  vi.spyOn(Math, 'random').mockImplementation(rng);
  vi.spyOn(crypto, 'getRandomValues').mockImplementation(a => {
    if (a instanceof Uint32Array) for (let i = 0; i < a.length; i++) a[i] = Math.floor(rng() * 2 ** 32);
    return a;
  });
}

export async function cardTable(robotDelay = 5) {
  const events = { emitEach: vi.fn(async (_rt: RoomRt) => {}), emit: vi.fn() };
  const voice = { say: vi.fn(async (_rt: RoomRt, _text: string) => ({})) };
  const registry = {
    isLive: vi.fn((_rt: RoomRt) => true),
    all: vi.fn((): RoomRt[] => []),
    setLive: vi.fn(async () => {}),
    saveRules: vi.fn(async () => {}),
  };
  const members = {
    nameOf: async (_rt: RoomRt, id: string) => id,
    emit: vi.fn(async (_rt: RoomRt, _user: string) => {}),
    setPlaying: vi.fn(async (_rt: RoomRt, _user: string, _playing: boolean) => {}),
  };
  const scores = { add: vi.fn(async (_rt: RoomRt, _user: string, _game: string, _pts: number) => {}) };
  const palmares = { record: vi.fn(async (_rt: RoomRt, _game: string, _data: object) => {}) };
  const switcher = { enter: vi.fn(async (_rt: RoomRt, _choice: ActivityChoice) => {}) };
  const options = {
    init: (rt: RoomRt) => void (rt.slots.tarotOptions = { tricksVisible: true }),
    view: () => ({}),
  };
  const module = await Test.createTestingModule({
    imports: [DiscoveryModule],
    providers: [
      CardsTable,
      CoincheGame,
      HoldemGame,
      TarotGame,
      TdcGame,
      { provide: ENV, useValue: { ROBOT_DELAY_MS: robotDelay } },
      { provide: RoomEvents, useValue: events },
      { provide: RoomVoice, useValue: voice },
      { provide: RoomRegistry, useValue: registry },
      { provide: RoomMembers, useValue: members },
      { provide: Scores, useValue: scores },
      { provide: Palmares, useValue: palmares },
      { provide: ActivitySwitch, useValue: switcher },
      { provide: TarotOptions, useValue: options },
    ],
  }).compile();
  module.useLogger(false);
  await module.init();
  const table = module.get(CardsTable),
    rt = playing(room({ key: 'TEST-ROOM' }));
  table.init(rt);
  return {
    module,
    table,
    rt,
    events,
    voice,
    registry,
    members,
    scores,
    palmares,
    switcher,
    coinche: module.get(CoincheGame),
    holdem: module.get(HoldemGame),
    tarot: module.get(TarotGame),
    tdc: module.get(TdcGame),
  };
}

/** The promises rejected and left unhandled while `run` goes (what kills the server process). */
export async function unhandledDuring(run: () => Promise<void>) {
  const seen: unknown[] = [];
  const h = (reason: unknown) => void seen.push(reason);
  process.on('unhandledRejection', h);
  try {
    await run();
    await new Promise(r => setImmediate(r)); // Node reports an unhandled rejection after the microtasks
  } finally {
    process.off('unhandledRejection', h);
  }
  return seen;
}

/** The errors logged by the server's Nest loggers (module.useLogger(false) mutes them, the spy still sees them). */
export const loggedErrors = () => vi.spyOn(Logger.prototype, 'error').mockImplementation(() => {});

/** The fake clock moves on by steps of `ms` until `done` (or `max` steps). */
export async function playUntil(done: () => boolean, ms = 50, max = 20_000) {
  for (let i = 0; i < max && !done(); i++) await vi.advanceTimersByTimeAsync(ms);
  return done();
}
