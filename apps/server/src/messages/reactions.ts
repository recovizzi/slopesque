import { and, eq } from 'drizzle-orm';
import type { Db } from '../db/db.module.js';
import { messages, reactions } from '../db/schema.js';

/** A message's reactions as a view carries them: each emoji and who gave it, in the order the reactions were given. */
export function reactionsOf(rows: readonly { emoji: string; accountId: string }[]): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const x of rows) (out[x.emoji] ??= []).push(x.accountId);
  return out;
}

/** Adds the account's reaction to a message of the room, or removes it when it had it: the message's reactions after
 *  (null: no such message in this room). */
export async function toggleReaction(db: Db, roomId: string, id: number, accountId: string, emoji: string) {
  const [m] = await db
    .select({ id: messages.id })
    .from(messages)
    .where(and(eq(messages.id, id), eq(messages.roomId, roomId)));
  if (!m) return null;
  const removed = await db
    .delete(reactions)
    .where(and(eq(reactions.messageId, id), eq(reactions.accountId, accountId), eq(reactions.emoji, emoji)))
    .returning();
  if (!removed.length) await db.insert(reactions).values({ messageId: id, accountId, emoji }).onConflictDoNothing();
  const all = await db.select().from(reactions).where(eq(reactions.messageId, id)).orderBy(reactions.at);
  return reactionsOf(all);
}
