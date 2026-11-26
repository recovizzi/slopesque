// What a room's timer (or any detached promise) runs its step through: a rejected promise left in a timer is an
// unhandled rejection, which stops the server and every room with it. Here a failing step is logged as an error (the
// room, what it did) and never thrown; a step whose room was deleted meanwhile (the console) ends quietly. The
// optional `recover` runs after a failure to leave the room's state sensible (it is guarded the same way).
import type { Logger } from '@nestjs/common';
import type { RoomRegistry } from './room-registry.js';
import type { RoomRt } from './room-rt.js';

/** Runs the step; resolves to whether it succeeded (never rejects). */
export async function safely(
  log: Logger,
  rooms: Pick<RoomRegistry, 'isLive'>,
  rt: RoomRt,
  what: string,
  step: () => unknown,
  recover?: () => unknown,
): Promise<boolean> {
  try {
    await step();
    return true;
  } catch (e) {
    const where = `room ${rt.room.key} (${rt.room.id})`;
    if (!rooms.isLive(rt)) {
      log.log(`${where}: ${what} skipped, the room was deleted (${String(e)})`);
      return false;
    }
    const error = e instanceof Error ? e : new Error(String(e));
    log.error(`${where}: ${what} failed: ${error.message}`, error.stack);
    if (recover) await safely(log, rooms, rt, `${what}: recovery`, recover);
    return false;
  }
}
