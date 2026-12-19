// The link previews kept in the chat's messages (`data.preview`), taken off when the page they show no longer leads
// where it did — a published book withdrawn or ended (BookPreviews says which addresses): the message, its text, its
// other data and its reactions stay. Each message changed is marked rewritten (a device that kept it gets it again
// at its next join, rewritten.ts) and given back by room, so the rooms being played can be sent it.
import { Inject, Injectable } from '@nestjs/common';
import { and, eq, inArray, sql } from 'drizzle-orm';
import type { MessageView } from '@slopesque/shared';
import { DB, type Db } from '../db/db.module.js';
import { messages } from '../db/schema.js';
import { MessageStore } from './message-store.service.js';

/** How many messages one statement changes, or one reading gives back. */
const BATCH = 500;
const previewUrl = sql<string>`${messages.data}->'preview'->>'url'`;
const chunks = <T>(list: readonly T[]) =>
  Array.from({ length: Math.ceil(list.length / BATCH) }, (_, i) => list.slice(i * BATCH, (i + 1) * BATCH));
/** `text` as a LIKE pattern matches it literally. */
const likeLiteral = (text: string) => text.replace(/[\\%_]/g, '\\$&');

@Injectable()
export class PreviewDrops {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly chat: MessageStore,
  ) {}

  /** Takes off every preview whose address is on `hostname` (http or https, any port) and that `leads` accepts (the
   *  exact rule: the pattern only narrows the reading); the ids of the messages changed, by room. */
  async drop(hostname: string, leads: (url: string) => boolean): Promise<Map<string, number[]>> {
    const found = await this.db
      .select({ id: messages.id, url: previewUrl })
      .from(messages)
      .where(sql`${previewUrl} ilike ${`http%://${likeLiteral(hostname)}%`}`);
    const hits = found.filter(m => leads(m.url));
    const urlOf = new Map(hits.map(m => [m.id, m.url]));
    const byRoom = new Map<string, number[]>();
    const now = new Date();
    for (const ids of chunks(hits.map(m => m.id))) {
      const batchUrls = [...new Set(ids.map(id => urlOf.get(id)!))];
      // only while the preview is still one of these (an edit made meanwhile keeps the preview of its new link)
      const changed = await this.db
        .update(messages)
        .set({ data: sql`nullif(${messages.data} - 'preview', '{}'::jsonb)`, rewrittenAt: now })
        .where(and(inArray(messages.id, ids), inArray(previewUrl, batchUrls)))
        .returning({ id: messages.id, roomId: messages.roomId });
      for (const m of changed) byRoom.set(m.roomId, [...(byRoom.get(m.roomId) ?? []), m.id]);
    }
    return byRoom;
  }

  /** These messages of the room as everyone sees them now (those gone left out). */
  async views(roomId: string, ids: readonly number[]): Promise<MessageView[]> {
    const out: MessageView[] = [];
    for (const part of chunks(ids)) {
      const rows = await this.db
        .select()
        .from(messages)
        .where(and(eq(messages.roomId, roomId), inArray(messages.id, part)))
        .orderBy(messages.id);
      out.push(...(await this.chat.views(rows, null)));
    }
    return out;
  }
}
