// Ma Petite Histoire's housekeeping (the apps' registry `housekeep`, run when the apps load, the app open or not): the
// red dot on its bubble when a book wants its owner — a backup due (30 days changed and not backed up), an online
// copy ending within 3 days. A small chunk of its own: the index's records read as they are, the model's reminders
// only (no schema, no store).
import { needsCare, type CareFields } from '@slopesque/book';
import { idbAvailable, listDatabases, openDb } from '../../lib/idb';
import { INDEX_DB_PREFIX, INDEX_VERSION, indexUpgrade, rawMetas } from './storage/index-db';

const text = (x: unknown): x is string => typeof x === 'string';
const textOrNull = (x: unknown): x is string | null => x === null || text(x);
const record = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null;

/** What the reminders read of an index's record; null when it is not a summary. */
export function careOf(raw: unknown): CareFields | null {
  if (!record(raw) || !record(raw.publish)) return null;
  const { backupAt, createdAt, updatedAt } = raw,
    { at, expiresAt } = raw.publish;
  if (!textOrNull(backupAt) || !text(createdAt) || !text(updatedAt) || !textOrNull(at) || !textOrNull(expiresAt))
    return null;
  return { backupAt, createdAt, updatedAt, publish: { at, expiresAt } };
}

/** Whether a book of the scope wants care: its dot set (and cleared when none does). A scope with no index yet
 *  (Ma Petite Histoire never opened there) is not created, as long as the browser lists its databases; when
 *  `indexedDB.databases` is missing, `listDatabases()` gives null and `openDb` creates the (empty) database. */
export async function housekeep(ctx: { scope: string; dot(on: boolean): void }, now = Date.now()): Promise<void> {
  if (!idbAvailable()) return;
  const name = INDEX_DB_PREFIX + ctx.scope;
  const names = await listDatabases();
  if (names && !names.includes(name)) return ctx.dot(false);
  const db = await openDb(name, INDEX_VERSION, indexUpgrade);
  try {
    const metas = await rawMetas(db);
    ctx.dot(
      metas.some(m => {
        const care = careOf(m);
        return !!care && needsCare(care, now);
      }),
    );
  } finally {
    db.close();
  }
}
