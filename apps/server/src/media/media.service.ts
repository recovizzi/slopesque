// Pictures (openspec: media-storage, data-retention, update-image-formats): read by their bytes (decode.ts), converted
// by usage (convert.ts: rotated by EXIF, metadata dropped, WebP, animation kept; a chat image in two versions, shown
// and large), stored once per (usage, SHA-256 of the file received) in RustFS, served by /media/:id (and /full). The
// file received lives in memory only, never written.
// Chat images and link previews live 7 days after their last sending; the rest lives while something uses it, and
// is deleted at once (the hourly sweep catches what is left). Nothing is kept for recovery: no backup.
import { createHash, randomBytes } from 'node:crypto';
import { Inject, Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { DeleteObjectsCommand, GetObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { HOUR, IMAGE_ERRORS, LIMITS, RETENTION } from '@slopesque/shared';
import { ENV, type Env } from '../config/config.module.js';
import { DB, type Db } from '../db/db.module.js';
import { media } from '../db/schema.js';
import { StorageService } from '../storage/storage.service.js';
import { CacheService } from '../cache/cache.service.js';
import { UserError } from '../errors.js';
import { convert, whole, type Converted } from './convert.js';
import { decode, formatOf } from './decode.js';
import { CHAT_FULL, FORMATS, type Usage } from './formats.js';

const EXPIRING: Usage[] = ['chat', 'preview'];
export type MediaRow = typeof media.$inferSelect;
interface Ticket {
  accountId: string;
  usage: Usage;
  until: number;
}

@Injectable()
export class MediaService implements OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger('Images');
  private readonly tickets = new Map<string, Ticket>();
  private timer: NodeJS.Timeout | null = null;

  constructor(
    @Inject(ENV) private readonly env: Env,
    @Inject(DB) private readonly db: Db,
    private readonly storage: StorageService,
    private readonly cache: CacheService,
  ) {}

  onModuleInit() {
    this.timer = setInterval(() => void this.sweep(), HOUR);
    this.timer.unref();
    setTimeout(() => void this.sweep(), 5000).unref();
  }
  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  url(id: string) {
    return `${this.env.PUBLIC_URL.replace(/\/+$/, '')}/media/${id}`;
  }
  /** A picture as a message shows it: its address and size, its large version's (the viewer's; null without one),
   *  whether it is animated and its number of pictures. */
  shown(row: MediaRow) {
    const full = row.fullKey ? `${this.url(row.id)}/full` : null;
    return { src: this.url(row.id), w: row.width, h: row.height, full, animated: row.animated, frames: row.frames };
  }

  /** A single-use upload ticket (2 min), given over the WebSocket: the code never goes in an HTTP request. */
  async ticket(accountId: string, usage: Usage) {
    if (!(await this.cache.allow(`uploads:${accountId}`, LIMITS.uploads.count, LIMITS.uploads.perMs)))
      throw new UserError("Doucement : trop d'images envoyées, attends une minute.");
    if ((await this.storage.check()) !== 'ok') throw new UserError('Images indisponibles pour le moment.');
    if ((await this.storage.usage()).level === 'full')
      throw new UserError('Stockage du serveur plein : les images sont refusées pour le moment.');
    const t = randomBytes(24).toString('base64url');
    this.tickets.set(t, { accountId, usage, until: Date.now() + 2 * 60_000 });
    for (const [k, v] of this.tickets) if (v.until < Date.now()) this.tickets.delete(k);
    return { ticket: t, url: `${this.env.PUBLIC_URL.replace(/\/+$/, '')}/api/media` };
  }

  /** Does this ticket exist (not used, not expired)? Checked before the body is even read. */
  hasTicket(ticket: string) {
    const t = this.tickets.get(ticket);
    return !!t && t.until > Date.now();
  }

  async upload(ticket: string, body: Buffer): Promise<MediaRow & { account: string }> {
    const t = this.tickets.get(ticket);
    this.tickets.delete(ticket);
    if (!t || t.until < Date.now()) throw new UserError('Envoi expiré : réessaie.');
    return { ...(await this.store(t.usage, body)), account: t.accountId };
  }

  /** Stores a picture for a usage (an upload, or a link preview's image read by the server): converted, stored once
   *  (the same file again gives the same picture). */
  async store(usage: Usage, body: Buffer): Promise<MediaRow> {
    if (!body.length) throw new UserError('Fichier vide.');
    if (body.length > LIMITS.maxUploadBytes) throw new UserError(IMAGE_ERRORS.tooBig);
    formatOf(body, this.env.IMAGES_HEIC); // refused before it is looked for: HEIC turned off is off for all
    const sha256 = createHash('sha256').update(body).digest('hex');
    const same = () => this.db.query.media.findFirst({ where: and(eq(media.usage, usage), eq(media.sha256, sha256)) });
    const found = await same();
    if (found) {
      // sent again: the same picture; a chat image lives a week from now
      if (EXPIRING.includes(usage))
        await this.db.update(media).set({ expiresAt: this.expiry() }).where(eq(media.id, found.id));
      return found;
    }
    const f = FORMATS[usage];
    const large = usage === 'chat' ? CHAT_FULL : null;
    const src = await decode(body, {
      heic: this.env.IMAGES_HEIC,
      animated: f.animated,
      side: Math.max(f.side, large?.side ?? 0),
      square: !!f.square,
    });
    let shown: Converted, full: Converted | null;
    try {
      shown = await convert(src, f);
      // a picture the chat already shows whole (small, at its first quality) needs no large version
      full = large && !whole(shown, src, f) ? await convert(src, large) : null;
    } catch {
      throw new UserError(IMAGE_ERRORS.unreadable);
    }
    const bucket = EXPIRING.includes(usage) ? this.storage.buckets.chat : this.storage.buckets.durable;
    const objectKey = `${usage}/${sha256}.webp`,
      fullKey = full ? `${usage}/${sha256}.full.webp` : null;
    try {
      await this.put(bucket, objectKey, shown.data);
      if (full) await this.put(bucket, fullKey!, full.data);
    } catch {
      throw new UserError('Images indisponibles pour le moment.');
    }
    const [row] = await this.db
      .insert(media)
      .values({
        usage,
        sha256,
        bucket,
        objectKey,
        mime: 'image/webp',
        width: shown.width,
        height: shown.height,
        bytes: shown.data.length,
        fullKey,
        fullBytes: full?.data.length ?? null,
        animated: shown.animated,
        frames: shown.frames,
        expiresAt: EXPIRING.includes(usage) ? this.expiry() : null,
      })
      .onConflictDoNothing()
      .returning();
    return row ?? (await same())!;
  }

  private put(Bucket: string, Key: string, Body: Buffer) {
    return this.storage.s3!.send(new PutObjectCommand({ Bucket, Key, Body, ContentType: 'image/webp' }));
  }

  private expiry() {
    return new Date(Date.now() + RETENTION.chatImages);
  }

  async get(id: string) {
    return /^[0-9a-f-]{36}$/.test(id)
      ? ((await this.db.query.media.findFirst({ where: eq(media.id, id) })) ?? null)
      : null;
  }

  /** A picture just uploaded, for this usage (an upload is only good for the usage of its ticket). */
  async picture(id: string, usage: string): Promise<MediaRow> {
    const row = await this.get(id);
    if (!row || row.usage !== usage) throw new UserError('Image introuvable : envoie-la de nouveau.');
    return row;
  }

  /** A stored file of this picture: the version shown, or its large one (`full`; the only one when it has none). */
  async stream(row: MediaRow, full = false) {
    const Key = full ? (row.fullKey ?? row.objectKey) : row.objectKey;
    const r = await this.storage.s3!.send(new GetObjectCommand({ Bucket: row.bucket, Key }));
    return r.Body as NodeJS.ReadableStream & { transformToByteArray(): Promise<Uint8Array> };
  }

  /** A poll's pictures kept while it is open (and an hour after, for its results): the default + the poll's duration. */
  async keepFor(ids: string[], ms: number) {
    if (ids.length)
      await this.db
        .update(media)
        .set({ expiresAt: new Date(Date.now() + HOUR + ms) })
        .where(inArray(media.id, ids));
  }

  /** Chat images kept a week from now: a Texte riche document sent or saved with them (openspec: add-richtext-app). */
  async renew(ids: string[]) {
    if (ids.length)
      await this.db
        .update(media)
        .set({ expiresAt: this.expiry() })
        .where(and(inArray(media.id, ids), eq(media.usage, 'chat')));
  }

  /** Deletes this picture now, row and file, wherever it is used (what uses it goes with it, or loses it: schema.ts):
   *  an admin's media:delete, a chat image its author took off (ChatService.edit, when no other message shows it). */
  async discard(id: string) {
    await this.db
      .update(media)
      .set({ expiresAt: new Date(0), usage: 'chat' })
      .where(eq(media.id, id));
    return this.sweep([id]);
  }

  /** Deletes pictures nothing uses any more (or expired), rows and files; `only`: just these ones, now. */
  async sweep(only?: string[]) {
    const ids = only?.length
      ? sql`and m.id in (${sql.join(
          only.map(i => sql`${i}::uuid`),
          sql`, `,
        )})`
      : sql``;
    try {
      const gone = await this.db.execute<{
        bucket: string;
        object_key: string;
        full_key: string | null;
        bytes: number;
        full_bytes: number | null;
      }>(sql`
        delete from media m where (
          (m.usage in ('chat', 'preview') and m.expires_at < now())
          or (m.usage not in ('chat', 'preview') and m.created_at < now() - ${only ? sql`interval '0'` : sql`interval '1 hour'`}
            and not exists (select 1 from stickers s where s.media_id = m.id)
            and not exists (select 1 from custom_emoji e where e.media_id = m.id)
            and not exists (select 1 from room_members r where r.photo_id = m.id)
            and not exists (select 1 from trump_art t where t.media_id = m.id)
            and not (m.usage = 'poll' and m.expires_at is not null and m.expires_at > now()))   -- a poll's picture: while its poll lasts
        ) ${ids} returning m.bucket, m.object_key, m.full_key, m.bytes, m.full_bytes`);
      if (!gone.length) return 0;
      const byBucket = new Map<string, string[]>();
      // a chat image's two versions go together
      for (const g of gone)
        byBucket.set(g.bucket, [...(byBucket.get(g.bucket) ?? []), g.object_key, ...(g.full_key ? [g.full_key] : [])]);
      for (const [Bucket, keys] of byBucket)
        for (let i = 0; i < keys.length; i += 1000) {
          await this.storage.s3
            ?.send(
              new DeleteObjectsCommand({
                Bucket,
                Delete: { Objects: keys.slice(i, i + 1000).map(Key => ({ Key })), Quiet: true },
              }),
            )
            .catch(() => {});
        }
      this.log.log(
        `${gone.length} image(s) supprimée(s), ${(gone.reduce((n, g) => n + Number(g.bytes) + Number(g.full_bytes ?? 0), 0) / 1024 / 1024).toFixed(1)} Mo libérés`,
      );
      return gone.length;
    } catch (e) {
      this.log.warn(`ménage impossible : ${(e as Error).message}`);
      return 0;
    }
  }
}
