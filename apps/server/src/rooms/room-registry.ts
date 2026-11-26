// The rooms being played, in memory (openspec: realtime-sync, design decision 4): who is connected (the Presence
// service keeps it, with a 15 s grace), the room's rules. Its numbered events are RoomEvents', what its rules say
// room-rules.ts' (the activities inject and call those directly). Durable facts
// go to Postgres: the room's own rules here, the members' rows in RoomMembers, the rankings in Scores, the room's
// lines in the chat through RoomVoice (design decision 12). The core every module depends on: it never names an
// activity.
import { Inject, Injectable } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import type { Socket } from 'socket.io';
import type { ActivityChoice, RoomEvent } from '@slopesque/shared';
import { DB, type Db } from '../db/db.module.js';
import { rooms } from '../db/schema.js';
import { UserError } from '../errors.js';
import { RoomEvents } from './room-events.js';
import type { RoomRt, SocketData } from './room-rt.js';
import { activityOf, scopeOf } from './room-rules.js';

@Injectable()
export class RoomRegistry {
  private readonly live = new Map<string, RoomRt>();

  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly events: RoomEvents,
  ) {}

  // ---------------------------------------------------------------- the rooms in memory
  get(id: string) {
    return this.live.get(id);
  }
  add(rt: RoomRt) {
    this.live.set(rt.room.id, rt);
  }
  remove(id: string) {
    this.live.delete(id);
  }
  all() {
    return [...this.live.values()];
  }
  /** Still the room being played (not deleted by the console since). */
  isLive(rt: RoomRt) {
    return this.live.get(rt.room.id) === rt;
  }

  roomOf(socket: Pick<Socket, 'data'>) {
    const id = (socket.data as SocketData).roomId,
      rt = id ? this.live.get(id) : null;
    if (!rt) throw new UserError("Tu n'es dans aucun salon.");
    return rt;
  }

  /** The players connected now (or within their grace): the voters of a vote launched now, the candidates of a
   *  round. */
  connected(rt: RoomRt) {
    return [...rt.members].filter(([, m]) => m.sockets.size > 0 || m.grace !== null).map(([id]) => id);
  }

  // ---------------------------------------------------------------- the rules
  /** A part of the room's rules changed: in memory first, then the whole of them written — two writes at the same
   *  time can't put back an older copy (each writes the latest). */
  async saveRules(rt: RoomRt, key: string, value: unknown) {
    rt.room = { ...rt.room, rules: { ...rt.room.rules, [key]: value } };
    await this.db.update(rooms).set({ rules: rt.room.rules }).where(eq(rooms.id, rt.room.id));
  }
  /** A game is running (its kind) or not (null): kept in the room's rules, to say it is lost after a restart. */
  async setLive(rt: RoomRt, what: string, on: string | null) {
    const live = { ...((rt.room.rules.live ?? {}) as Record<string, string>) };
    if (on) live[what] = on;
    else delete live[what];
    await this.saveRules(rt, 'live', live);
  }
  /** What a restart found running (setLive): `what`'s kind, or undefined. */
  wasLive(rt: RoomRt, what: string) {
    return ((rt.room.rules.live ?? {}) as Record<string, string | undefined>)[what];
  }

  // ---------------------------------------------------------------- left for the core's own services
  // The chat, the votes and the activity switch still emit and read the activity here (task 7.4 moves them to
  // RoomEvents and room-rules.ts); nothing else may: inject RoomEvents, call activityOf / scopeOf / requireHost.
  /** @deprecated RoomEvents.emit. */
  emit(rt: RoomRt, e: RoomEvent) {
    this.events.emit(rt, e);
  }
  /** @deprecated activityOf (room-rules.ts). */
  activity(rt: RoomRt): ActivityChoice {
    return activityOf(rt);
  }
  /** @deprecated scopeOf (room-rules.ts). */
  scope(rt: RoomRt) {
    return scopeOf(rt);
  }
}
