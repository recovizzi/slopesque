// A room's full state (RoomState, openspec: realtime-sync): what a player gets when he joins, or again when the console
// changed the room behind its back — its members, its chat (a page, or what came since the device's last message),
// its stickers and emoji, the activity and each activity's part as this player may see it.
import { Injectable } from '@nestjs/common';
import type { RoomState } from '@slopesque/shared';
import { MessageStore } from '../../messages/message-store.service.js';
import { RoomLibrary } from '../../chat/library.service.js';
import { Activities } from '../activities.service.js';
import { RoomMembers } from '../room-members.service.js';
import type { RoomRt } from '../room-rt.js';
import { activityOf, scopeOf } from '../room-rules.js';

@Injectable()
export class RoomStates {
  constructor(
    private readonly members: RoomMembers,
    private readonly chat: MessageStore,
    private readonly library: RoomLibrary,
    private readonly activities: Activities,
  ) {}

  async of(rt: RoomRt, me: string, after: number | null = null): Promise<RoomState> {
    const r = rt.room;
    return {
      sequence: rt.seq,
      room: { key: r.key, name: r.name, createdAt: r.createdAt.getTime() },
      me,
      host: r.hostId,
      members: await this.members.list(rt),
      chat: after ? await this.chat.since(r.id, r.createdAt, me, after) : await this.chat.page(r.id, r.createdAt, me),
      serverTime: Date.now(),
      stickers: await this.library.stickers(rt),
      emoji: await this.library.emoji(rt),
      activity: activityOf(rt),
      scope: scopeOf(rt),
      notice: this.notice(rt),
      ...Object.assign({}, ...this.activities.all().map(a => a.view(rt, me))),
    } as RoomState;
  }

  /** A game lost by a restart, said to whoever comes within 30 min. */
  private notice(rt: RoomRt) {
    return rt.notice && Date.now() - rt.notice.at < 30 * 60_000
      ? { id: rt.notice.id, title: rt.notice.title, text: rt.notice.text }
      : null;
  }
}
