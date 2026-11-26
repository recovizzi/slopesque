// The rankings of a room (openspec: game-session): a ranking per game (its scoreKey) in each member's row;
// « Réinitialiser la partie » puts the one of the game being played back to zero (the others, and the Palmarès, kept).
import { Inject, Injectable } from '@nestjs/common';
import { and, eq, sql } from 'drizzle-orm';
import { SCORE_NAMES, scoreKey } from '@slopesque/shared';
import { DB, type Db } from '../db/db.module.js';
import { roomMembers } from '../db/schema.js';
import { UserError } from '../errors.js';
import { Activities } from './activities.service.js';
import { RoomMembers } from './room-members.service.js';
import type { RoomRt } from './room-rt.js';
import { activityOf, requireHost } from './room-rules.js';
import { RoomVoice } from './room-voice.service.js';

@Injectable()
export class Scores {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly activities: Activities,
    private readonly members: RoomMembers,
    private readonly voice: RoomVoice,
  ) {}

  /** A player's points in one game's ranking (its scoreKey). */
  async add(rt: RoomRt, user: string, game: string, pts: number) {
    const total = sql`to_jsonb(coalesce((${roomMembers.scores}->>${game})::int, 0) + ${pts}::int)`;
    await this.db
      .update(roomMembers)
      .set({ scores: sql`jsonb_set(${roomMembers.scores}, ${`{${game}}`}::text[], ${total})` })
      .where(and(eq(roomMembers.roomId, rt.room.id), eq(roomMembers.accountId, user)));
  }

  /** « Réinitialiser la partie »: the ranking of the game being played back to zero (the others, and the Palmarès,
   *  kept); its activity starts again from its first round (the Demi-disque). */
  async reset(rt: RoomRt, me: string) {
    requireHost(rt, me);
    const key = scoreKey(activityOf(rt));
    if (!key) throw new UserError("Cette activité n'a pas de classement.");
    await this.db
      .update(roomMembers)
      .set({ scores: sql`${roomMembers.scores} - ${key}::text` })
      .where(eq(roomMembers.roomId, rt.room.id));
    await this.activities.of(activityOf(rt).activity)?.reset?.(rt);
    for (const m of await this.members.list(rt)) await this.members.emit(rt, m.id); // the absent ones too
    await this.voice.say(rt, `Le classement ${SCORE_NAMES[key]} est remis à zéro (le palmarès est gardé).`);
  }
}
