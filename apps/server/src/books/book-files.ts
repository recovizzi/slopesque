// The books' files in their own bucket (media-storage, « Compartiment des livres publiés »; T-185): under the book's
// internal id, a texture or a sound by its fingerprint (`<id>/f/<sha256>.webp|mp3`: a republication sends only what
// changed), the manifest, the preview picture and the cover's thumbnail by the build hash. No file is shared between two books: a book's
// files are its prefix.
import { Inject, Injectable, type Logger } from '@nestjs/common';
import { GetObjectCommand, ListObjectsV2Command, PutObjectCommand, type S3Client } from '@aws-sdk/client-s3';
import { ENV, type Env } from '../config/config.module.js';
import { removeObjects } from '../storage/remove-objects.js';
import { StorageService } from '../storage/storage.service.js';
import type { BookFileKind } from '../db/schema.js';

/** Each kind's extension and the type the server serves it with (never the one a client announced). */
export const BOOK_FILE_TYPES: Record<BookFileKind, { ext: string; type: string }> = {
  texture: { ext: 'webp', type: 'image/webp' },
  audio: { ext: 'mp3', type: 'audio/mpeg' },
  manifest: { ext: 'json', type: 'application/json; charset=utf-8' },
  og: { ext: 'jpg', type: 'image/jpeg' },
  cover: { ext: 'webp', type: 'image/webp' },
};

/** Where a file of a book is: a texture or a sound by its SHA-256, the manifest, the preview and the cover's thumbnail
 *  by the build hash. */
export function bookKey(bookId: string, kind: BookFileKind, hash: string) {
  const ext = BOOK_FILE_TYPES[kind].ext;
  return kind === 'texture' || kind === 'audio' ? `${bookId}/f/${hash}.${ext}` : `${bookId}/${kind}-${hash}.${ext}`;
}

/** An object of the bucket: its size and when it was written (milliseconds). */
export interface Stored {
  bytes: number;
  at: number;
}

/** The handler of a deletion that failed (the storage down): one warning, nothing freed, the sweep will take the files. */
export const leftToSweep = (log: Pick<Logger, 'warn'>, what: string) => (e: unknown) => {
  log.warn(`fichiers de ${what} laissés au ménage : ${(e as Error).message}`);
  return 0;
};

/** The storage does not answer (or is not configured). */
export class BooksStorageDown extends Error {}

@Injectable()
export class BookFiles {
  readonly bucket: string;

  constructor(
    @Inject(ENV) env: Env,
    private readonly storage: StorageService,
  ) {
    this.bucket = env.S3_BUCKET_BOOKS;
  }

  private s3(): S3Client {
    if (!this.storage.s3) throw new BooksStorageDown('stockage non configuré');
    return this.storage.s3;
  }

  /** A call to the storage: any failure is the storage's (BooksStorageDown). */
  private async call<T>(run: (s3: S3Client) => Promise<T>): Promise<T> {
    const s3 = this.s3();
    try {
      return await run(s3);
    } catch (e) {
      throw new BooksStorageDown((e as Error).message);
    }
  }

  async put(key: string, body: Buffer, type: string) {
    await this.call(s3 =>
      s3.send(
        new PutObjectCommand({
          Bucket: this.bucket,
          Key: key,
          Body: body,
          ContentType: type,
          ContentLength: body.length,
        }),
      ),
    );
  }

  /** The objects under `prefix` (every one: the listing's pages followed). */
  async list(prefix = ''): Promise<Map<string, Stored>> {
    const out = new Map<string, Stored>();
    let token: string | undefined;
    do {
      const r = await this.call(s3 =>
        s3.send(new ListObjectsV2Command({ Bucket: this.bucket, Prefix: prefix, ContinuationToken: token })),
      );
      for (const o of r.Contents ?? [])
        if (o.Key) out.set(o.Key, { bytes: Number(o.Size ?? 0), at: o.LastModified?.getTime() ?? 0 });
      token = r.IsTruncated ? r.NextContinuationToken : undefined;
    } while (token);
    return out;
  }

  /** An object as a stream, or null when it is not there; BooksStorageDown when the storage does not answer. */
  async read(key: string): Promise<{ body: NodeJS.ReadableStream; bytes: number | null } | null> {
    const s3 = this.s3();
    try {
      const r = await s3.send(new GetObjectCommand({ Bucket: this.bucket, Key: key }));
      return { body: r.Body as NodeJS.ReadableStream, bytes: r.ContentLength ?? null };
    } catch (e) {
      if ((e as { name?: string }).name === 'NoSuchKey') return null;
      throw new BooksStorageDown((e as Error).message);
    }
  }

  async readBuffer(key: string): Promise<Buffer | null> {
    const r = await this.read(key);
    if (!r) return null;
    const chunks: Buffer[] = [];
    for await (const c of r.body) chunks.push(typeof c === 'string' ? Buffer.from(c) : c);
    return Buffer.concat(chunks);
  }

  /** Deletes these objects (by batches): the bytes really freed; a failure is counted in one warning. */
  remove(log: Pick<Logger, 'warn'>, objects: { key: string; bytes: number }[]) {
    return removeObjects(
      this.storage,
      log,
      objects.map(o => ({ bucket: this.bucket, ...o })),
    );
  }

  /** Deletes a book's every file (its prefix): the bytes freed. */
  async removeBook(log: Pick<Logger, 'warn'>, bookId: string) {
    const all = await this.list(`${bookId}/`);
    return this.remove(
      log,
      [...all].map(([key, o]) => ({ key, bytes: o.bytes })),
    );
  }
}
