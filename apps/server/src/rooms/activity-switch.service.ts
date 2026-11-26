// Switching a room's activity (openspec: game-session): each activity cancels its round (said in the chat) or carries
// it on elsewhere, the one chosen prepares its format; then a new session, saved and said. A service of the core: the
// hub switches on /activity (or an accepted vote), an activity when a round starts from elsewhere (« Distribuer » from
// the chat). It knows the activities only through Nest's discovery (Activities), never by their classes, so any
// activity may inject it without a cycle (design decision 12: no switch installed from outside).
import { Inject, Injectable } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import type { ActivityChoice } from '@slopesque/shared';
import { DB, type Db } from '../db/db.module.js';
import { rooms } from '../db/schema.js';
import { Activities } from './activities.service.js';
import { RoomRegistry } from './room-registry.js';
import type { RoomRt } from './room-rt.js';
import { RoomVoice } from './room-voice.service.js';

@Injectable()
export class ActivitySwitch {
  constructor(@Inject(DB) private readonly db: Db, private readonly rooms: RoomRegistry,
    private readonly activities: Activities, private readonly voice: RoomVoice) {}

  /** A round starts from another activity (« Distribuer » from the chat…): the room switches to its activity first. */
  async enter(rt: RoomRt, choice: ActivityChoice) {
    if (this.rooms.activity(rt).activity !== choice.activity) await this.to(rt, choice);
  }

  /** The activity changes: each activity cancels its round (said in the chat) or carries it on elsewhere — the one
   *  chosen keeps its own (a round that just started switches to its activity); then a new session. */
  async to(rt: RoomRt, choice: ActivityChoice) {
    const all = this.activities.all();
    if (!this.activities.same(this.rooms.activity(rt), choice)) {
      const lost: string[] = [];
      for (const a of all) { const l = await a.cancel?.(rt, choice); if (l) lost.push(l); }
      const verb = lost.length > 1 ? 'sont annulés' : 'est annulé(e)';
      if (lost.length) await this.voice.say(rt, `Changement d'activité : ${lost.join(' et ')} en cours ${verb}.`, true);
    }
    for (const a of all) await a.choose?.(rt, choice);
    const scope = ((rt.room.rules.scope as number | undefined) ?? 0) + 1;   // a new session
    rt.room = { ...rt.room, rules: { ...rt.room.rules, activity: choice, scope } };
    await this.db.update(rooms).set({ rules: rt.room.rules }).where(eq(rooms.id, rt.room.id));
    this.rooms.emit(rt, { type: 'activity', activity: choice, scope: this.rooms.scope(rt) });
    for (const a of all) await a.chosen?.(rt, choice);
  }
}
