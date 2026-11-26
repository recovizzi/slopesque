// The social credit (openspec: chat-activity, /credit-social): a player gives another credit (never himself), said in
// the chat by a credit line (who, to whom, how much, its tier and words) written by the ChatService.
import { Inject, Injectable } from '@nestjs/common';
import { and, eq, sql } from 'drizzle-orm';
import { creditWord, tierOf } from '@slopesque/engines';
import { ChatService } from '../chat/chat.service.js';
import { DB, type Db } from '../db/db.module.js';
import { roomMembers } from '../db/schema.js';
import { UserError } from '../errors.js';
import { RoomEvents } from './room-events.js';
import { RoomMembers } from './room-members.service.js';
import type { RoomRt } from './room-rt.js';

@Injectable()
export class SocialCredit {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly chat: ChatService,
    private readonly events: RoomEvents,
    private readonly members: RoomMembers,
  ) {}

  /** /credit-social: never to oneself; said in the chat with the change. */
  async give(rt: RoomRt, me: string, to: string, delta: number) {
    if (to === me) throw new UserError('Impossible de se donner du crédit soi-même.');
    const [row] = await this.db
      .update(roomMembers)
      .set({ credit: sql`${roomMembers.credit} + ${delta}` })
      .where(and(eq(roomMembers.roomId, rt.room.id), eq(roomMembers.accountId, to)))
      .returning();
    if (!row) throw new UserError("Ce joueur n'est plus dans le salon.");
    const message = await this.chat.sendCredit(rt.room.id, {
      by: me,
      to,
      delta,
      tier: tierOf(delta).name,
      words: creditWord(Math.abs(delta)),
    });
    this.events.emit(rt, { type: 'message', message });
    await this.members.emit(rt, to);
  }
}
