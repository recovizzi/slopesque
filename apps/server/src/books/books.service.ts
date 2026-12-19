// The publication's intents (book-publish; T-184, T-190, T-195): a name checked while it is typed, an upload ticket
// (rights, quotas, room on the server, name), my books online, « Prolonger », « Retirer », and my book's card sent to
// my room's chat (« Envoyer le lien dans le chat »). A book is known by its internal id (D-16), drawn by the server at
// its first ticket; its public name is the one the author chose. The upload itself goes over HTTP (book-uploads.ts).
// What Slopesque shows of a book follows each change (BookFollow).
import { randomUUID } from 'node:crypto';
import { Injectable, Logger } from '@nestjs/common';
import { checkPublishName, type PublishNameReason } from '@slopesque/book';
import {
  BOOK_ERRORS,
  BOOK_UPLOAD,
  bookQuotaError,
  bookWeightError,
  LIMITS,
  type BookNameCheck,
  type BookNameReason,
  type BookOnline,
  type BookTicket,
} from '@slopesque/shared';
import { CacheService } from '../cache/cache.service.js';
import { UserError } from '../errors.js';
import { StorageService } from '../storage/storage.service.js';
import { BookFiles, leftToSweep } from './book-files.js';
import { RoomEvents } from '../rooms/room-events.js';
import type { RoomRt } from '../rooms/room-rt.js';
import { BookCards } from './book-cards.js';
import { BookFollow } from './book-follow.js';
import { BookReader } from './book-reader.js';
import { BookStore } from './book-store.js';
import { BookUploads, UPLOAD_ERRORS } from './book-uploads.js';
import { bookOnline } from './book-view.js';
import { BooksConfig } from './books-config.js';

const REASONS: Record<PublishNameReason, BookNameReason> = {
  empty: 'invalid',
  'too-short': 'short',
  'too-long': 'long',
  reserved: 'reserved',
};

export interface TicketAsk {
  bookId: string | null;
  name: string;
  bytes: number;
  fileCount: number;
}

@Injectable()
export class BooksService {
  private readonly log = new Logger('Livres');

  constructor(
    private readonly config: BooksConfig,
    private readonly reader: BookReader,
    private readonly store: BookStore,
    private readonly files: BookFiles,
    private readonly uploads: BookUploads,
    private readonly storage: StorageService,
    private readonly cache: CacheService,
    private readonly follow: BookFollow,
    private readonly cards: BookCards,
    private readonly events: RoomEvents,
  ) {}

  /** The name folded, and whether this book may take it (its own name is free for it). */
  async checkName(accountId: string, input: string, bookId: string | null): Promise<BookNameCheck> {
    if (!(await this.cache.allow(`bookNames:${accountId}`, LIMITS.bookNames.count, LIMITS.bookNames.perMs)))
      throw new UserError(BOOK_ERRORS.names);
    return this.nameFor(accountId, input, bookId);
  }

  private async nameFor(accountId: string, input: string, bookId: string | null): Promise<BookNameCheck> {
    const c = checkPublishName(input);
    if (!c.ok) return { ok: false, name: c.name, reason: REASONS[c.reason] };
    const holder = await this.store.online(c.name);
    if (holder && !(holder.id === bookId && holder.ownerId === accountId))
      return { ok: false, name: c.name, reason: 'taken' };
    return { ok: true, name: c.name };
  }

  async ticket(accountId: string, ask: TicketAsk): Promise<BookTicket> {
    if (!this.config.enabled) throw new UserError(BOOK_ERRORS.off);
    if (!this.reader.build) throw new UserError(BOOK_ERRORS.unavailable);
    if (!(await this.cache.allow(`bookPublish:${accountId}`, LIMITS.bookPublish.count, LIMITS.bookPublish.perMs)))
      throw new UserError(BOOK_ERRORS.busy);
    if (!(await this.store.isMember(accountId))) throw new UserError(BOOK_ERRORS.rights);
    if ((await this.storage.check()) !== 'ok') throw new UserError(BOOK_ERRORS.unavailable);
    if ((await this.storage.usage()).level === 'full') throw new UserError(BOOK_ERRORS.full);
    if (ask.bytes > this.config.maxBytes) throw new UserError(bookWeightError(ask.bytes, this.config.maxBytes));
    if (ask.fileCount > BOOK_UPLOAD.maxFiles) throw new UserError(UPLOAD_ERRORS.tooManyFiles);
    const bookId = await this.bookFor(accountId, ask.bookId);
    if ((await this.store.countMine(accountId, bookId)) >= this.config.bookLimit)
      throw new UserError(bookQuotaError(this.config.bookLimit));
    const name = await this.nameFor(accountId, ask.name, bookId);
    if (!name.ok) return name;
    const ticket = this.uploads.give(accountId, bookId, name.name);
    return { ok: true, ticket, bookId, name: name.name, url: this.config.uploadUrl };
  }

  /** The book this upload is for: mine (online or not yet purged, or a draft of mine), else a new one. */
  private async bookFor(accountId: string, bookId: string | null): Promise<string> {
    if (bookId === null) return randomUUID();
    const row = await this.store.byId(bookId);
    const owner = row?.ownerId ?? this.uploads.draftOwner(bookId);
    if (owner === null) return randomUUID();
    if (owner !== accountId) throw new UserError(BOOK_ERRORS.owner);
    return bookId;
  }

  async list(accountId: string): Promise<BookOnline[]> {
    return (await this.store.mine(accountId)).map(b => bookOnline(this.config, b));
  }

  /** Online again for the whole duration from now. */
  async extend(accountId: string, bookId: string): Promise<BookOnline> {
    const row = await this.store.extend(accountId, bookId, new Date(Date.now() + this.config.lifetimeMs));
    if (!row) throw new UserError(BOOK_ERRORS.offline);
    await this.follow.updated(row);
    return bookOnline(this.config, row);
  }

  /** Offline at once, its name free; its files deleted now (else at the sweep, the storage being down); Slopesque's
   *  previews of its address forgotten and its cards offline (never in the way: a failure is logged). */
  async unpublish(accountId: string, bookId: string): Promise<null> {
    const row = await this.store.remove(bookId, accountId);
    if (!row) throw new UserError(BOOK_ERRORS.offline);
    await this.follow.gone([row]);
    await this.files.removeBook(this.log, bookId).catch(leftToSweep(this.log, `« ${row.name} »`));
    this.log.log(`« ${row.name} » retiré par son auteur`);
    return null;
  }

  /** My book online, its card sent to my room's chat as my message, for everyone (the server writes the card). */
  async send(rt: RoomRt, accountId: string, bookId: string): Promise<null> {
    if (!this.config.enabled) throw new UserError(BOOK_ERRORS.off);
    const row = await this.store.byId(bookId);
    if (!row || row.expiresAt.getTime() <= Date.now()) throw new UserError(BOOK_ERRORS.offline);
    if (row.ownerId !== accountId) throw new UserError(BOOK_ERRORS.notMine);
    const message = await this.cards.send(rt.room.id, accountId, row);
    this.events.emit(rt, { type: 'message-added', message });
    return null;
  }
}
