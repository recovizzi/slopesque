// What a change of the room's library rewrites in its chat (openspec: add-stickers-app, design decisions 4, 5, 7): an
// emoji renamed — its `:old:` written `:new:` in the room's messages (their mentions and literal names moved with the
// text, never rewritten inside them; a poll's question left alone: it lives in its data) and in their reactions —, a
// sticker deleted — detached from the room's messages (« Sticker plus disponible »). Each message rewritten is marked
// (`rewritten_at`, and the replies that quote it), so a device that kept it gets it again at its next join, and sent to
// everyone now: `message-edited` with its quote (no « modifié » mark: its author changed nothing), `message-updated`,
// `reactions`.
import { Inject, Injectable } from '@nestjs/common';
import { and, eq, inArray, ne, sql } from 'drizzle-orm';
import { literalsOf, mentionsOf, renameEmojiIn } from '@slopesque/shared';
import { DB, type Db } from '../db/db.module.js';
import { messages, reactions, type MessageData } from '../db/schema.js';
import { RoomEvents } from '../rooms/room-events.js';
import type { RoomRt } from '../rooms/room-rt.js';
import { ChatService } from './chat.service.js';
import { quote, type Row } from './message-views.js';

@Injectable()
export class ChatRewrites {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly chat: ChatService,
    private readonly events: RoomEvents,
  ) {}

  /** `:from:` becomes `:to:` in the room's messages and reactions. */
  async renameEmoji(rt: RoomRt, from: string, to: string) {
    const roomId = rt.room.id,
      code = `:${from}:`,
      now = new Date();
    const found = await this.db
      .select()
      .from(messages)
      .where(and(eq(messages.roomId, roomId), ne(messages.kind, 'poll'), sql`strpos(${messages.text}, ${code}) > 0`));
    const changed: Row[] = [];
    for (const m of found) {
      const mentions = mentionsOf(m.data),
        literal = literalsOf(m.data);
      const r = renameEmojiIn(m.text, from, to, [...mentions, ...literal]);
      if (!r) continue;
      const data: MessageData = { ...m.data };
      if (mentions.length) data.mentions = r.ranges.slice(0, mentions.length);
      if (literal.length) data.literal = r.ranges.slice(mentions.length);
      const [u] = await this.db
        .update(messages)
        .set({ text: r.text, data, rewrittenAt: now })
        .where(eq(messages.id, m.id))
        .returning();
      if (u) changed.push(u);
    }
    if (changed.length) {
      await this.markReplies(roomId, changed, now);
      const views = await this.chat.views(changed, null);
      changed.forEach((u, i) =>
        this.events.emit(rt, { type: 'message-edited', message: views[i]!, quote: quote(u.id, u) }),
      );
    }
    await this.renameReactions(rt, from, to);
  }

  /** A reaction `:from:` becomes `:to:` (a `:to:` the same player already gave, left by a deleted emoji, takes it). */
  private async renameReactions(rt: RoomRt, from: string, to: string) {
    const inRoom = sql`${reactions.messageId} in (select id from messages where room_id = ${rt.room.id})`;
    await this.db.execute(sql`
      delete from reactions r where r.emoji = ${`:${from}:`} and r.message_id in (select id from messages where room_id = ${rt.room.id})
        and exists (select 1 from reactions o where o.message_id = r.message_id and o.account_id = r.account_id and o.emoji = ${`:${to}:`})`);
    const moved = await this.db
      .update(reactions)
      .set({ emoji: `:${to}:` })
      .where(and(eq(reactions.emoji, `:${from}:`), inRoom))
      .returning({ id: reactions.messageId });
    const ids = [...new Set(moved.map(x => x.id))];
    if (!ids.length) return;
    const all = await this.db.select().from(reactions).where(inArray(reactions.messageId, ids)).orderBy(reactions.at);
    for (const id of ids) {
      const r: Record<string, string[]> = {};
      for (const x of all) if (x.messageId === id) (r[x.emoji] ??= []).push(x.accountId);
      this.events.emit(rt, { type: 'reactions', id, reactions: r });
    }
  }

  /** The room's messages that showed this sticker lose it (« Sticker plus disponible »). */
  async detachSticker(rt: RoomRt, mediaId: string) {
    const detached = await this.db
      .update(messages)
      .set({ mediaId: null, rewrittenAt: new Date() })
      .where(and(eq(messages.roomId, rt.room.id), eq(messages.mediaId, mediaId), eq(messages.mediaKind, 'sticker')))
      .returning();
    for (const message of await this.chat.views(detached, null))
      this.events.emit(rt, { type: 'message-updated', message });
  }

  /** The replies that quote a rewritten message: their quote changed too. */
  private async markReplies(roomId: string, quoted: Row[], at: Date) {
    await this.db
      .update(messages)
      .set({ rewrittenAt: at })
      .where(
        and(
          eq(messages.roomId, roomId),
          inArray(
            messages.replyTo,
            quoted.map(m => m.id),
          ),
        ),
      );
  }
}
