// What a change of the room's library rewrites in its chat (openspec: add-stickers-app, design decisions 4, 5, 7): an
// emoji renamed — its `:old:` written `:new:` in the room's messages (their mentions and literal names moved with the
// text, never rewritten inside them; a poll's question left alone: it lives in its data) and in their reactions —, a
// sticker deleted — detached from the room's messages (« Sticker plus disponible »). Each message rewritten is marked
// (`rewritten_at`, and the replies that quote it), so a device that kept it gets it again at its next join, and sent to
// everyone now: `message-edited` with its quote (no « modifié » mark: its author changed nothing), `message-updated`,
// `reactions`. A Texte riche document follows too (add-richtext-app): its emoji renamed in its text (renameEmojiInDoc,
// its mentions moved), a sticker deleted from it (its picture then resolved as gone).
import { Inject, Injectable } from '@nestjs/common';
import { and, eq, inArray, isNull, ne, sql } from 'drizzle-orm';
import {
  docText,
  literalsOf,
  mentionsOf,
  renameEmojiIn,
  renameEmojiInDoc,
  type Mention,
  type MentionClaim,
  type TextRange,
} from '@slopesque/shared';
import { DB, type Db } from '../db/db.module.js';
import { messages, reactions, type MessageData } from '../db/schema.js';
import { RoomEvents } from '../rooms/room-events.js';
import type { RoomRt } from '../rooms/room-rt.js';
import { reactionsOf } from '../messages/reactions.js';
import { MessageStore } from '../messages/message-store.service.js';
import { docOf, quote, type Row } from '../messages/message-views.js';

/** A message's new text and data. */
interface Rewritten {
  text: string;
  data: MessageData;
}
/** How many times a message changed under a rewrite is read again before it is left as it is. */
const REWRITE_TRIES = 5;
/** The stored data is still this (as read: none, or the same JSON). */
const sameData = (data: MessageData | null) =>
  data === null ? isNull(messages.data) : sql`${messages.data} = ${JSON.stringify(data)}::jsonb`;

/** A message's `:from:` written `:to:`, its mentions and literal names moved with its text (null: none in it). */
function renamedText(m: Row, from: string, to: string): Rewritten | null {
  const mentions = mentionsOf(m.data),
    literal = literalsOf(m.data);
  const r = renameEmojiIn<Mention | TextRange>(m.text, from, to, [...mentions, ...literal]);
  if (!r) return null;
  const data: MessageData = { ...m.data };
  if (mentions.length) data.mentions = r.ranges.slice(0, mentions.length) as Mention[]; // moved: the mentions come first
  if (literal.length) data.literal = r.ranges.slice(mentions.length);
  return { text: r.text, data };
}

/** A document's `:from:` written `:to:`: its whole text again, its mentions at their new places. */
function renamedDoc(m: Row, from: string, to: string): Rewritten | null {
  const doc = renameEmojiInDoc(docOf(m)!, from, to);
  if (!doc) return null;
  const { text, claims } = docText(doc);
  const data: MessageData = { ...m.data, doc };
  if (mentionsOf(m.data).length) data.mentions = moved(mentionsOf(m.data), claims);
  return { text, data };
}

@Injectable()
export class ChatRewrites {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly chat: MessageStore,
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
      const u = await this.rewrite(m, now, row =>
        docOf(row) ? renamedDoc(row, from, to) : renamedText(row, from, to),
      );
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

  /** A message rewritten from what it holds: `change` gives its new text and data (null: nothing to change), written
   *  only if nobody changed it since it was read (an edit, a link's preview); else read again and changed again. */
  private async rewrite(first: Row, now: Date, change: (m: Row) => Rewritten | null) {
    let m: Row | undefined = first;
    for (let tries = 0; m && tries < REWRITE_TRIES; tries++) {
      const next = change(m);
      if (!next) return null;
      const [u] = await this.db
        .update(messages)
        .set({ ...next, rewrittenAt: now })
        .where(and(eq(messages.id, m.id), eq(messages.text, m.text), sameData(m.data)))
        .returning();
      if (u) return u;
      [m] = await this.db.select().from(messages).where(eq(messages.id, m.id));
    }
    return null;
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
      const r = reactionsOf(all.filter(x => x.messageId === id));
      this.events.emit(rt, { type: 'reactions', id, reactions: r });
    }
  }

  /** The room's messages that showed this sticker lose it (« Sticker plus disponible »); its documents (`stickerId`:
   *  the sticker's id, which they keep) show it gone, resolved again. */
  async detachSticker(rt: RoomRt, mediaId: string, stickerId: string) {
    const now = new Date();
    const detached = await this.db
      .update(messages)
      .set({ mediaId: null, rewrittenAt: now })
      .where(and(eq(messages.roomId, rt.room.id), eq(messages.mediaId, mediaId), eq(messages.mediaKind, 'sticker')))
      .returning();
    detached.push(
      ...(await this.db
        .update(messages)
        .set({ rewrittenAt: now })
        .where(
          and(
            eq(messages.roomId, rt.room.id),
            eq(messages.kind, 'doc'),
            sql`strpos(${messages.data}::text, ${stickerId}) > 0`,
          ),
        )
        .returning()),
    );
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

/** A document's mentions after its text changed: each one kept (in order) at the place of the next claim of the same
 *  member or word (docText gives them all, in order). */
export function moved(kept: readonly Mention[], claims: readonly MentionClaim[]): Mention[] {
  const key = (x: { id?: string; special?: string }) => x.id ?? `@${x.special}`;
  let i = 0;
  return kept.flatMap(m => {
    while (i < claims.length && key(claims[i]!) !== key(m)) i++;
    const c = claims[i++];
    return c ? [{ ...m, at: c.at }] : [];
  });
}
