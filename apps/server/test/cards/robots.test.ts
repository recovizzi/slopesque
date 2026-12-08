// The card table's timers (CardsTable.schedule) with the four games played by robots alone: a step that fails (the
// table's event or a chat line not sent) is logged with its room and game, never rejected out of its timer, and the
// table goes on to the round's end; failing again and again, it stops (said in the log) until a player's move; a
// deleted room's steps don't run; the server stopping clears the timers.
import { Logger } from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RoomRt } from '../../src/rooms/room-rt.js';
import { MAX_FAILURES } from '../../src/activities/cards/timers.js';
import { cardTable, loggedErrors, playUntil, seeded, unhandledDuring } from './fixture.js';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
  seeded(11);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

type Setup = Awaited<ReturnType<typeof cardTable>>;
const GAMES: { key: string; deal: (t: Setup) => Promise<void>; done: (rt: RoomRt) => boolean }[] = [
  { key: 'tdc', deal: t => t.table.deal(t.rt, 'tdc'), done: rt => rt.slots.tdc?.turn === null },
  { key: 'tarot', deal: t => t.table.deal(t.rt, 'tarot'), done: rt => !!rt.slots.tarot?.result },
  { key: 'holdem', deal: t => t.table.deal(t.rt, 'holdem'), done: rt => !!rt.slots.holdem.game?.over },
  { key: 'coinche', deal: t => t.table.deal(t.rt, 'coinche'), done: rt => !!rt.slots.coinche.game?.over },
];

describe('the card table’s timers', () => {
  it.each(GAMES)('$key: a failed step is logged, nothing unhandled, the robots play to the end', async game => {
    const t = await cardTable(),
      errors = loggedErrors();
    let emits = 0,
      says = 0;
    t.events.emitEach.mockImplementation(async () => {
      if (++emits === 4) throw new Error('the sockets are gone');
    });
    t.voice.say.mockImplementation(async () => {
      if (++says === 3) throw new Error('the database is gone');
      return {};
    });
    const unhandled = await unhandledDuring(async () => {
      await game.deal(t);
      expect(await playUntil(() => game.done(t.rt))).toBe(true);
    });
    expect(unhandled).toEqual([]);
    const logged = errors.mock.calls.map(c => String(c[0]));
    expect(logged.some(l => l.startsWith(`room TEST-ROOM (${t.rt.room.id}), ${game.key}: `))).toBe(true);
    expect(logged.some(l => /failed: the sockets are gone$/.test(l))).toBe(true);
  });

  it.each(GAMES)('$key: failing again and again, the table stops (said), then a move starts it again', async game => {
    const t = await cardTable(),
      errors = loggedErrors();
    let broken = false,
      emits = 0;
    t.events.emitEach.mockImplementation(async () => {
      if (++emits === 3) broken = true;
      if (broken) throw new Error('the sockets are gone');
    });
    const unhandled = await unhandledDuring(async () => {
      await game.deal(t);
      await vi.advanceTimersByTimeAsync(60_000);
    });
    expect(unhandled).toEqual([]);
    const logged = errors.mock.calls.map(c => String(c[0]));
    expect(logged.filter(l => / failed: /.test(l))).toHaveLength(MAX_FAILURES);
    expect(logged.at(-1)).toMatch(/the table stops; a player's move or « Distribuer » starts it again$/);
    expect(t.rt.slots.cards.robot).toBeNull();
    broken = false;
    await t.table.after(t.rt, t.table.turnOf(t.rt)); // a player's move: the table looks at whose turn it is
    expect(await playUntil(() => game.done(t.rt))).toBe(true);
  });

  it("a deleted room's step does not run; the server stopping clears every table's timers", async () => {
    const t = await cardTable();
    await t.table.deal(t.rt, 'tdc');
    const before = structuredClone(t.rt.slots.tdc);
    t.registry.isLive.mockReturnValue(false);
    await vi.advanceTimersByTimeAsync(1000);
    expect(t.rt.slots.tdc).toEqual(before);
    t.registry.isLive.mockReturnValue(true);
    await t.table.after(t.rt, t.table.turnOf(t.rt));
    expect(t.rt.slots.cards.robot).not.toBeNull();
    t.registry.all.mockReturnValue([t.rt]);
    await t.module.close();
    expect(t.rt.slots.cards.robot).toBeNull();
    await vi.advanceTimersByTimeAsync(1000);
    expect(t.rt.slots.tdc).toEqual(before);
  });

  it('a room deleted during a step: the step ends there, no error, nothing looked at again', async () => {
    const t = await cardTable(),
      errors = loggedErrors(),
      said = vi.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
    await t.table.deal(t.rt, 'coinche');
    t.voice.say.mockImplementation(async () => {
      t.registry.isLive.mockReturnValue(false); // the console deletes the room: its lines can't be written
      throw new Error('insert or update on table "messages" violates foreign key constraint');
    });
    const unhandled = await unhandledDuring(() => playUntil(() => !t.registry.isLive(t.rt)).then(() => {}));
    await vi.advanceTimersByTimeAsync(10_000);
    expect(unhandled).toEqual([]);
    expect(errors).not.toHaveBeenCalled();
    expect(said.mock.calls.map(c => String(c[0]))).toEqual([
      expect.stringMatching(/^room TEST-ROOM \(.+\), coinche: .+ stopped, the room was deleted \(Error: insert/),
    ]);
  });
});
