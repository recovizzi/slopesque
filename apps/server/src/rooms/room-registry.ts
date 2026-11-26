// The rooms being played, in memory (openspec: realtime-sync, design decision 4): who is connected (the Presence
// service keeps it, with a 15 s grace), the room's rules and activity, its numbered events (RoomEvents). Durable facts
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
import { RoomMembers } from './room-members.service.js';
import type { RoomRt, SocketData } from './room-rt.js';
import { activityOf, requireHost, scopeOf } from './room-rules.js';
import { RoomVoice } from './room-voice.service.js';
import { Scores } from './scores.service.js';

@Injectable()
export class RoomRegistry {
  private readonly live = new Map<string, RoomRt>();

  constructor(@Inject(DB) private readonly db: Db, private readonly events: RoomEvents,
    private readonly members: RoomMembers, private readonly voice: RoomVoice, private readonly scores: Scores) {}

  // ---------------------------------------------------------------- the rooms in memory
  get(id: string) { return this.live.get(id); }
  add(rt: RoomRt) { this.live.set(rt.room.id, rt); }
  remove(id: string) { this.live.delete(id); }
  all() { return [...this.live.values()]; }
  /** Still the room being played (not deleted by the console since). */
  isLive(rt: RoomRt) { return this.live.get(rt.room.id) === rt; }

  roomOf(socket: Pick<Socket, 'data'>) {
    const id = (socket.data as SocketData).roomId, rt = id ? this.live.get(id) : null;
    if (!rt) throw new UserError('Tu n\'es dans aucun salon.');
    return rt;
  }

  /** The players connected now (or within their grace): the voters of a vote launched now, the candidates of a
   *  round. */
  connected(rt: RoomRt) {
    return [...rt.members].filter(([, m]) => m.sockets.size > 0 || m.grace !== null).map(([id]) => id);
  }

  // ---------------------------------------------------------------- events (RoomEvents)
  /** The room's Socket.IO channel. */
  to(rt: RoomRt) { return this.events.to(rt); }
  emit(rt: RoomRt, e: RoomEvent) { this.events.emit(rt, e); }
  /** Each player gets the event as he may see it (the host's answer hidden until the reveal, his own hand…). */
  emitEach(rt: RoomRt, event: (me: string) => RoomEvent) { return this.events.emitEach(rt, event); }

  // ---------------------------------------------------------------- rules, activity, host
  /** A part of the room's rules changed: in memory first, then the whole of them written — two writes at the same
   *  time can't put back an older copy (each writes the latest). */
  async saveRules(rt: RoomRt, key: string, value: unknown) {
    rt.room = { ...rt.room, rules: { ...rt.room.rules, [key]: value } };
    await this.db.update(rooms).set({ rules: rt.room.rules }).where(eq(rooms.id, rt.room.id));
  }
  /** A game is running (its kind) or not (null): kept in the room's rules, to say it is lost after a restart. */
  async setLive(rt: RoomRt, what: string, on: string | null) {
    const live = { ...((rt.room.rules.live ?? {}) as Record<string, string>) };
    if (on) live[what] = on; else delete live[what];
    await this.saveRules(rt, 'live', live);
  }
  /** What a restart found running (setLive): `what`'s kind, or undefined. */
  wasLive(rt: RoomRt, what: string) {
    return ((rt.room.rules.live ?? {}) as Record<string, string | undefined>)[what];
  }

  /** The activity played now: the chat (the room with no activity, the protocol's default) until one is chosen. */
  activity(rt: RoomRt): ActivityChoice { return activityOf(rt); }
  /** The session of the activity: a new one each time an activity is chosen. */
  scope(rt: RoomRt) { return scopeOf(rt); }
  hostOnly(rt: RoomRt, me: string) { requireHost(rt, me); }

  // ---------------------------------------------------------------- the card games' shortcuts
  // The card games (activities/cards/, changed in parallel by task 6.8) still reach these through the registry; every
  // other module injects RoomVoice, RoomMembers and Scores. Once the card games do too, these go.
  /** RoomVoice.say. */
  say(rt: RoomRt, text: string, general = false) { return this.voice.say(rt, text, general); }
  /** RoomMembers.nameOf. */
  nameOf(rt: RoomRt, id: string) { return this.members.nameOf(rt, id); }
  /** RoomMembers.emit. */
  emitMember(rt: RoomRt, id: string) { return this.members.emit(rt, id); }
  /** RoomMembers.setPlaying. */
  setPlaying(rt: RoomRt, user: string, playing: boolean) { return this.members.setPlaying(rt, user, playing); }
  /** Scores.add. */
  addScore(rt: RoomRt, user: string, game: string, pts: number) { return this.scores.add(rt, user, game, pts); }
}
