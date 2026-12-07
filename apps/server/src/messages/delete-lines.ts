import { inArray } from 'drizzle-orm';
import type { Db } from '../db/db.module.js';
import { messages } from '../db/schema.js';

/** Deletes chat lines by id, with the database or inside a transaction (a line that goes with what it announces). */
export async function deleteLines(tx: Pick<Db, 'delete'>, ids: readonly number[]) {
  if (ids.length) await tx.delete(messages).where(inArray(messages.id, [...ids]));
}
