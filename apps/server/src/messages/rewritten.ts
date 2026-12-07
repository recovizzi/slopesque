// The messages of a room the server rewrote (openspec: add-stickers-app, design decision 7: ChatRewrites) that a
// device may have kept as they were: a join gets them again (MessageStore.since).
import { and, eq, lte, sql } from 'drizzle-orm';
import type { Db } from '../db/db.module.js';
import { messages } from '../db/schema.js';

/** At most this many messages a join gets again for a rewrite (the device keeps 300: chat-cache.ts). */
const REWRITTEN_MAX = 300;

/** The messages of a room the server rewrote after the device's last one (`after`) was written, up to `upTo` (the
 *  ones after it come anyway), the newest first: what a join adds to its page (MessageStore.since). */
export function rewrittenSince(db: Db, roomId: string, after: number, upTo: number) {
  const seen = db.select({ at: messages.createdAt }).from(messages).where(eq(messages.id, after));
  return db
    .select()
    .from(messages)
    .where(and(eq(messages.roomId, roomId), lte(messages.id, upTo), sql`${messages.rewrittenAt} > (${seen})`))
    .orderBy(sql`${messages.id} desc`)
    .limit(REWRITTEN_MAX);
}
