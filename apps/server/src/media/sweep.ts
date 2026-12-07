// The media's sweep (openspec: media-storage, data-retention): the pictures nothing uses any more, or expired, deleted —
// rows and files (every version of a picture together). Chat images and link previews go at their end; the others
// when nothing shows them (a sticker, an emoji, a member's photo, a card of a creation, a proposition's picture — its
// images and the stickers it shows) an hour after their upload, a poll's while its poll lasts, a card's freed 6 hours
// after (a deal keeps it), a proposition's draft image 7 days after its upload.
import type { Logger } from '@nestjs/common';
import { DeleteObjectsCommand } from '@aws-sdk/client-s3';
import { sql } from 'drizzle-orm';
import type { Db } from '../db/db.module.js';
import type { StorageService } from '../storage/storage.service.js';

/** A picture's row as it was deleted: where its files are and how much they weighed. */
type Gone = {
  bucket: string;
  object_key: string;
  full_key: string | null;
  still_key: string | null;
  bytes: number;
  full_bytes: number | null;
  still_bytes: number | null;
};
const RETURNING = sql`returning m.bucket, m.object_key, m.full_key, m.still_key, m.bytes, m.full_bytes, m.still_bytes`;

/** The files of the pictures deleted (every version together), a failure logged: the row is gone, so nothing will ask
 *  for the file again, but the storage must be told. */
async function removeFiles(storage: StorageService, log: Logger, gone: Gone[]) {
  const byBucket = new Map<string, string[]>();
  for (const g of gone)
    byBucket.set(g.bucket, [
      ...(byBucket.get(g.bucket) ?? []),
      g.object_key,
      ...[g.full_key, g.still_key].filter((k): k is string => !!k),
    ]);
  for (const [Bucket, keys] of byBucket)
    for (let i = 0; i < keys.length; i += 1000) {
      try {
        await storage.s3?.send(
          new DeleteObjectsCommand({
            Bucket,
            Delete: { Objects: keys.slice(i, i + 1000).map(Key => ({ Key })), Quiet: true },
          }),
        );
      } catch (e) {
        log.warn(`fichiers non supprimés (${Bucket}) : ${(e as Error).message}`);
      }
    }
}

const megabytes = (gone: Gone[]) =>
  (
    gone.reduce((n, g) => n + Number(g.bytes) + Number(g.full_bytes ?? 0) + Number(g.still_bytes ?? 0), 0) /
    1024 /
    1024
  ).toFixed(1);

/** Deletes pictures nothing uses any more (or expired), rows and files; `only`: just these ones, now. */
export async function sweepMedia(db: Db, storage: StorageService, log: Logger, only?: string[]) {
  const ids = only?.length
    ? sql`and m.id in (${sql.join(
        only.map(i => sql`${i}::uuid`),
        sql`, `,
      )})`
    : sql``;
  try {
    const gone = await db.execute<Gone>(sql`
      delete from media m where (
        (m.usage in ('chat', 'preview') and m.expires_at < now())
        or (m.usage not in ('chat', 'preview') and m.created_at < now() - ${only ? sql`interval '0'` : sql`interval '1 hour'`}
          and not exists (select 1 from stickers s where s.media_id = m.id)
          and not exists (select 1 from custom_emoji e where e.media_id = m.id)
          and not exists (select 1 from room_members r where r.photo_id = m.id)
          and not exists (select 1 from card_design_cards c where c.media_id = m.id)
          and not exists (select 1 from proposal_media p where p.media_id = m.id)
          -- a poll's picture: while its poll lasts; a card's freed: 6 hours (a deal keeps it); a proposition's draft
          -- image: 7 days
          and not (m.usage in ('poll', 'card', 'proposal') and m.expires_at is not null and m.expires_at > now()))
      ) ${ids} ${RETURNING}`);
    if (!gone.length) return 0;
    await removeFiles(storage, log, gone);
    log.log(`${gone.length} image(s) supprimée(s), ${megabytes(gone)} Mo libérés`);
    return gone.length;
  } catch (e) {
    log.warn(`ménage impossible : ${(e as Error).message}`);
    return 0;
  }
}

/** Deletes this picture now, row and files, wherever it is used (what uses it goes with it, or loses it: schema.ts). */
export async function discardMedia(db: Db, storage: StorageService, log: Logger, id: string) {
  try {
    const gone = await db.execute<Gone>(sql`delete from media m where m.id = ${id}::uuid ${RETURNING}`);
    await removeFiles(storage, log, gone);
    return gone.length;
  } catch (e) {
    log.warn(`suppression impossible : ${(e as Error).message}`);
    return 0;
  }
}
