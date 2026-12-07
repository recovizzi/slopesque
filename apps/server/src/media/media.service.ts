// Pictures (openspec: media-storage, data-retention, update-image-formats): read by their bytes (decode.ts), converted
// by usage (convert.ts: rotated by EXIF, metadata dropped, WebP, animation kept; a chat image in two versions, shown
// and large), stored once per (usage, SHA-256 of the file received) in RustFS, served by /media/:id (and /full). The
// file received lives in memory only, never written.
// Chat images and link previews live 7 days after their last sending; a proposition's image 7 days as a draft, then
// while a proposition shows it (add-proposals-app); the rest lives while something uses it, and is deleted at once (the
// hourly sweep catches what is left). Nothing is kept for recovery: no backup.
import { createHash, randomBytes } from 'node:crypto';
import { Inject, Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { GetObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
import { and, eq, inArray } from 'drizzle-orm';
import { HOUR, IMAGE_ERRORS, LIMITS, RETENTION } from '@slopesque/shared';
import { ENV, type Env } from '../config/config.module.js';
import { DB, type Db } from '../db/db.module.js';
import { media } from '../db/schema.js';
import { StorageService } from '../storage/storage.service.js';
import { CacheService } from '../cache/cache.service.js';
import { UserError } from '../errors.js';
import { cardVersions, type CardJob } from './card.js';
import { convert, whole, type Converted } from './convert.js';
import { decode, formatOf } from './decode.js';
import { CHAT_FULL, FORMATS, type Usage } from './formats.js';
import { discardMedia, sweepMedia } from './sweep.js';

/** What a player is told when the storage cannot be reached or is not configured. */
export const IMAGES_UNAVAILABLE = 'Images indisponibles pour le moment.';

/** In the chat's bucket, 7 days after their last sending. */
const EXPIRING: Usage[] = ['chat', 'preview'];
/** 7 days after their last upload as a draft's, in the durable bucket; then kept while used (held, sweep.ts). */
const DRAFTED: Usage[] = ['proposal'];
/** Kept in two versions, the one shown and the large one for the viewer. */
const LARGE: Usage[] = ['chat', 'proposal'];
const weekLong = (usage: Usage) => EXPIRING.includes(usage) || DRAFTED.includes(usage);
export type MediaRow = typeof media.$inferSelect;
interface Ticket {
  accountId: string;
  usage: Usage;
  until: number;
  /** A card's picture: its shape and frame. */
  card?: CardJob;
}
/** The versions of a picture to keep: the one shown, its large one, an animated card's first picture. */
interface Versions {
  shown: Converted;
  full: Converted | null;
  still: Converted | null;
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

  /** A single-use upload ticket (2 min), given over the WebSocket: the code never goes in an HTTP request. A card's
   *  picture says its shape and frame (decks:ticket). */
  async ticket(accountId: string, usage: Usage, card?: CardJob) {
    if (!(await this.cache.allow(`uploads:${accountId}`, LIMITS.uploads.count, LIMITS.uploads.perMs)))
      throw new UserError("Doucement : trop d'images envoyées, attends une minute.");
    if ((await this.storage.check()) !== 'ok') throw new UserError(IMAGES_UNAVAILABLE);
    if ((await this.storage.usage()).level === 'full')
      throw new UserError('Stockage du serveur plein : les images sont refusées pour le moment.');
    const t = randomBytes(24).toString('base64url');
    this.tickets.set(t, { accountId, usage, until: Date.now() + 2 * 60_000, ...(card ? { card } : {}) });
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
    const row = t.card ? await this.store('card', body, t.card) : await this.store(t.usage, body);
    return { ...row, account: t.accountId };
  }

  /** Stores a picture for a usage (an upload, or a link preview's image read by the server): converted, stored once
   *  (the same file again gives the same picture; a card's: the same file and frame). */
  async store(usage: Usage, body: Buffer, card?: CardJob): Promise<MediaRow> {
    if (!body.length) throw new UserError('Fichier vide.');
    if (body.length > LIMITS.maxUploadBytes) throw new UserError(IMAGE_ERRORS.tooBig);
    formatOf(body, this.env.IMAGES_HEIC); // refused before it is looked for: HEIC turned off is off for all
    const hash = createHash('sha256').update(body);
    if (card) hash.update(`|card:${card.shape}:${card.crop ? JSON.stringify(card.crop) : ''}`);
    const sha256 = hash.digest('hex');
    const same = () => this.db.query.media.findFirst({ where: and(eq(media.usage, usage), eq(media.sha256, sha256)) });
    const found = await same();
    if (found) {
      // sent again: the same picture; a chat image (a draft's) lives a week from now
      if (weekLong(usage)) await this.db.update(media).set({ expiresAt: this.expiry() }).where(eq(media.id, found.id));
      return found;
    }
    let v: Versions;
    try {
      v = usage === 'card' ? await this.cardVersions(body, card) : await this.versions(usage, body);
    } catch (e) {
      if (e instanceof UserError) throw e;
      throw new UserError(IMAGE_ERRORS.unreadable);
    }
    return (await this.keep(usage, sha256, v)) ?? (await same())!;
  }

  /** A picture's versions for its usage: the one shown; a chat image's (a proposition's) large one, unless the shown one
   *  is whole. */
  private async versions(usage: Exclude<Usage, 'card'>, body: Buffer): Promise<Versions> {
    const f = FORMATS[usage];
    const large = LARGE.includes(usage) ? CHAT_FULL : null;
    const src = await decode(body, {
      heic: this.env.IMAGES_HEIC,
      animated: f.animated,
      side: Math.max(f.side, large?.side ?? 0),
      square: !!f.square,
    });
    const shown = await convert(src, f);
    // a picture the chat already shows whole (small, at its first quality) needs no large version
    return { shown, full: large && !whole(shown, src, f) ? await convert(src, large) : null, still: null };
  }

  /** A card's: table, large, and an animation's first picture. */
  private async cardVersions(body: Buffer, card: CardJob | undefined): Promise<Versions> {
    const v = await cardVersions(body, card ?? { shape: 'trump', crop: null }, this.env.IMAGES_HEIC);
    return { shown: v.table, full: v.large, still: v.still };
  }

  /** Its files written (S3), then its row (null: another upload of the same file got there first). */
  private async keep(usage: Usage, sha256: string, { shown, full, still }: Versions) {
    const bucket = EXPIRING.includes(usage) ? this.storage.buckets.chat : this.storage.buckets.durable;
    const objectKey = `${usage}/${sha256}.webp`,
      fullKey = full ? `${usage}/${sha256}.full.webp` : null,
      stillKey = still ? `${usage}/${sha256}.still.webp` : null;
    try {
      await this.put(bucket, objectKey, shown.data);
      if (full) await this.put(bucket, fullKey!, full.data);
      if (still) await this.put(bucket, stillKey!, still.data);
    } catch {
      throw new UserError(IMAGES_UNAVAILABLE);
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
        stillKey,
        stillBytes: still?.data.length ?? null,
        animated: shown.animated,
        frames: shown.frames,
        expiresAt: weekLong(usage) ? this.expiry() : null,
      })
      .onConflictDoNothing()
      .returning();
    return row ?? null;
  }

  /** The storage's client; without storage configured, the pictures are unavailable (said as when it is unreachable). */
  private client() {
    if (!this.storage.s3) throw new UserError(IMAGES_UNAVAILABLE);
    return this.storage.s3;
  }

  private put(Bucket: string, Key: string, Body: Buffer) {
    return this.client().send(new PutObjectCommand({ Bucket, Key, Body, ContentType: 'image/webp' }));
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

  /** A stored file of this picture: the version shown, its large one (`full`; the only one when it has none), or an
   *  animated card's first picture (`still`; the one shown when it has none). */
  async stream(row: MediaRow, full: boolean | 'still' = false) {
    const Key =
      full === 'still' ? (row.stillKey ?? row.objectKey) : full ? (row.fullKey ?? row.objectKey) : row.objectKey;
    const r = await this.client().send(new GetObjectCommand({ Bucket: row.bucket, Key }));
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

  /** A proposition's images published (add-proposals-app): no longer a draft's, kept while a proposition shows them
   *  (sweep.ts), gone at the next sweep once none does. */
  async hold(ids: string[]) {
    if (ids.length)
      await this.db
        .update(media)
        .set({ expiresAt: null })
        .where(and(inArray(media.id, ids), eq(media.usage, 'proposal')));
  }

  /** Card pictures a creation shows again (kept while it does), or freed by one (6 hours more: a deal keeps them). */
  async cards(ids: string[], freed: boolean) {
    const expiresAt = freed ? new Date(Date.now() + 6 * HOUR) : null;
    if (ids.length)
      await this.db
        .update(media)
        .set({ expiresAt })
        .where(and(inArray(media.id, ids), eq(media.usage, 'card')));
  }

  /** Deletes this picture now, row and file, wherever it is used (what uses it goes with it, or loses it: schema.ts):
   *  an admin's media:delete, a chat image its author took off (MessageStore.edit, when no other message shows it). */
  async discard(id: string) {
    return discardMedia(this.db, this.storage, this.log, id);
  }

  /** Deletes pictures nothing uses any more (or expired), rows and files; `only`: just these ones, now. */
  async sweep(only?: string[]) {
    return sweepMedia(this.db, this.storage, this.log, only);
  }
}
