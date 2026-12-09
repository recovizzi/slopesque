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
import { EXPIRING, HELD_TO_EXPIRY, type Usage } from './formats.js';

/** A picture's row as it was deleted: where its files are and how much they weighed. */
export type Gone = {
  bucket: string;
  object_key: string;
  full_key: string | null;
  still_key: string | null;
  bytes: number;
  full_bytes: number | null;
  still_bytes: number | null;
};
const RETURNING = sql`returning m.bucket, m.object_key, m.full_key, m.still_key, m.bytes, m.full_bytes, m.still_bytes`;
/** At most this many keys in one DeleteObjects call (the S3 limit). */
const BATCH = 1000;

/** A list of usages, as the SQL compares them. */
const usages = (list: readonly Usage[]) =>
  sql.join(
    list.map(u => sql`${u}`),
    sql`, `,
  );

/** The files of the pictures deleted (every version together): the bytes really freed. The files the storage did not
 *  delete (the errors of its answer, a failed call, no storage) are counted in a warning: the row is gone, so nothing
 *  will ask for them again, but they stay in their bucket. */
export async function removeFiles(storage: Pick<StorageService, 's3'>, log: Pick<Logger, 'warn'>, gone: Gone[]) {
  const files = gone.flatMap(g => [
    { bucket: g.bucket, key: g.object_key, bytes: Number(g.bytes) },
    ...(g.full_key ? [{ bucket: g.bucket, key: g.full_key, bytes: Number(g.full_bytes ?? 0) }] : []),
    ...(g.still_key ? [{ bucket: g.bucket, key: g.still_key, bytes: Number(g.still_bytes ?? 0) }] : []),
  ]);
  const byBucket = new Map<string, string[]>();
  for (const f of files) byBucket.set(f.bucket, [...(byBucket.get(f.bucket) ?? []), f.key]);
  const failed = new Set<string>(),
    reasons = new Set<string>();
  let failures = 0;
  const fail = (bucket: string, keys: readonly (string | undefined)[], reason: string) => {
    failures += keys.length;
    for (const k of keys) if (k !== undefined) failed.add(`${bucket}/${k}`);
    reasons.add(`${bucket} : ${reason}`);
  };
  for (const [Bucket, keys] of byBucket)
    for (let i = 0; i < keys.length; i += BATCH) {
      const batch = keys.slice(i, i + BATCH);
      if (!storage.s3) {
        fail(Bucket, batch, 'stockage non configuré');
        continue;
      }
      try {
        const r = await storage.s3.send(
          new DeleteObjectsCommand({ Bucket, Delete: { Objects: batch.map(Key => ({ Key })), Quiet: true } }),
        );
        for (const e of r.Errors ?? []) fail(Bucket, [e.Key], e.Code ?? e.Message ?? 'erreur');
      } catch (e) {
        fail(Bucket, batch, (e as Error).message);
      }
    }
  if (failures) log.warn(`${failures} fichier(s) non supprimé(s) (${[...reasons].join(' ; ')})`);
  return files.filter(f => !failed.has(`${f.bucket}/${f.key}`)).reduce((n, f) => n + f.bytes, 0);
}

const megabytes = (bytes: number) => (bytes / 1024 / 1024).toFixed(1);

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
        (m.usage in (${usages(EXPIRING)}) and m.expires_at < now())
        or (m.usage not in (${usages(EXPIRING)}) and m.created_at < now() - ${only ? sql`interval '0'` : sql`interval '1 hour'`}
          and not exists (select 1 from stickers s where s.media_id = m.id)
          and not exists (select 1 from custom_emoji e where e.media_id = m.id)
          and not exists (select 1 from room_members r where r.photo_id = m.id)
          and not exists (select 1 from card_design_cards c where c.media_id = m.id)
          and not exists (select 1 from proposal_media p where p.media_id = m.id)
          -- a poll's picture: while its poll lasts; a card's freed: 6 hours (a deal keeps it); a proposition's draft
          -- image: 7 days
          and not (m.usage in (${usages(HELD_TO_EXPIRY)}) and m.expires_at is not null and m.expires_at > now()))
      ) ${ids} ${RETURNING}`);
    if (!gone.length) return 0;
    const freed = await removeFiles(storage, log, gone);
    log.log(`${gone.length} image(s) supprimée(s), ${megabytes(freed)} Mo libérés`);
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
