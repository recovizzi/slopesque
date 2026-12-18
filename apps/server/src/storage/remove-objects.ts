// Deleting objects of the buckets, whoever owns them (the media's sweep, the books' files).
import type { Logger } from '@nestjs/common';
import { DeleteObjectsCommand } from '@aws-sdk/client-s3';
import type { StorageService } from './storage.service.js';

/** An object to delete: its bucket, its key and what it weighs. */
export interface ObjectToRemove {
  bucket: string;
  key: string;
  bytes: number;
}
/** At most this many keys in one DeleteObjects call (the S3 limit). */
const BATCH = 1000;

/** Deletes these objects (by batches per bucket): the bytes really freed. The ones the storage did not delete (the
 *  errors of its answer, a failed call, no storage) are counted in one warning. */
export async function removeObjects(
  storage: Pick<StorageService, 's3'>,
  log: Pick<Logger, 'warn'>,
  files: ObjectToRemove[],
) {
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
