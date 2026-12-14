// A book's upload over HTTP (T-184, T-193, T-195c), each request with its ticket (X-Ticket): the manifest first —
// checked whole, the files it names by fingerprint, what the server lacks answered —, then one file per request (its
// bytes judged, its fingerprint recomputed), then the commit: every file there, the weight within the limit, the
// manifest the server writes (the files' addresses, the build hash for its own reader) and the preview picture stored,
// and the book switched to its new version in one transaction. The files of an abandoned upload wait for a retry,
// then the sweep takes them.
import { createHash } from 'node:crypto';
import { Injectable, Logger } from '@nestjs/common';
import { bookBuildHash, mapManifestFiles, type BookManifest } from '@slopesque/book';
import { BOOK_ERRORS, bookQuotaError, bookWeightError, type BookOnline } from '@slopesque/shared';
import { UserError } from '../errors.js';
import { checkAudio, checkTexture } from './book-bytes.js';
import { BOOK_FILE_TYPES, BookFiles, bookKey } from './book-files.js';
import { readManifest } from './book-manifest.js';
import { BookReader } from './book-reader.js';
import { BookStore, type BookFileRow } from './book-store.js';
import { BookTickets, type BookTicket } from './book-tickets.js';
import { bookOnline } from './book-view.js';
import { BooksConfig } from './books-config.js';
import { ogBackground, ogImage } from './og-image.js';

export const UPLOAD_ERRORS = {
  manifestFirst: "Envoie d'abord le manifeste.",
  unexpected: 'Fichier refusé : le manifeste ne le nomme pas.',
  damaged: 'Fichier abîmé : son empreinte ne correspond pas. Réessaie.',
} as const;

export type Committed = BookOnline | { reason: 'taken' } | { reason: 'missing'; missing: string[] };

const sha256 = (b: Buffer) => createHash('sha256').update(b).digest('hex');

@Injectable()
export class BookUploads {
  private readonly log = new Logger('Livres');
  private readonly tickets: BookTickets;

  constructor(
    private readonly config: BooksConfig,
    private readonly reader: BookReader,
    private readonly store: BookStore,
    private readonly files: BookFiles,
  ) {
    this.tickets = new BookTickets(config.keepMs);
  }

  give(accountId: string, bookId: string, name: string) {
    return this.tickets.give(accountId, bookId, name);
  }
  draftOwner(bookId: string) {
    return this.tickets.draftOwner(bookId);
  }
  hasTicket(ticket: string) {
    return this.tickets.get(ticket) !== null;
  }

  private ticket(ticket: string): BookTicket {
    const t = this.tickets.get(ticket);
    if (!t) throw new UserError(BOOK_ERRORS.ticket);
    return t;
  }

  /** The keys of the book's files already stored, with their size. */
  private stored(bookId: string) {
    return this.files.list(`${bookId}/f/`);
  }

  /** The manifest, checked: the fingerprints the server does not have yet for this book. */
  async manifest(ticket: string, body: Buffer): Promise<{ missing: string[] }> {
    const t = this.ticket(ticket);
    const build = this.reader.build;
    if (!build) throw new UserError(BOOK_ERRORS.unavailable);
    const r = readManifest(body, build.versions);
    if (!r.ok) throw new UserError(r.error);
    t.manifest = { manifest: r.manifest, files: r.files, bytes: body.length };
    const have = await this.stored(t.bookId);
    return {
      missing: [...r.files].filter(([sha, kind]) => !have.has(bookKey(t.bookId, kind, sha))).map(([sha]) => sha),
    };
  }

  /** A file the manifest names, by its fingerprint. */
  async file(ticket: string, sha: string, body: Buffer): Promise<null> {
    const t = this.ticket(ticket);
    if (!t.manifest) throw new UserError(UPLOAD_ERRORS.manifestFirst);
    const kind = t.manifest.files.get(sha);
    if (!kind) throw new UserError(UPLOAD_ERRORS.unexpected);
    if (sha256(body) !== sha) throw new UserError(UPLOAD_ERRORS.damaged);
    if (kind === 'texture') await checkTexture(body);
    else checkAudio(body);
    await this.files.put(bookKey(t.bookId, kind, sha), body, BOOK_FILE_TYPES[kind].type);
    return null;
  }

  async commit(ticket: string): Promise<Committed> {
    const t = this.ticket(ticket);
    const build = this.reader.build;
    if (!build) throw new UserError(BOOK_ERRORS.unavailable);
    if (!t.manifest) throw new UserError(UPLOAD_ERRORS.manifestFirst);
    const have = await this.stored(t.bookId);
    const rows: BookFileRow[] = [];
    const missing: string[] = [];
    for (const [sha, kind] of t.manifest.files) {
      const o = have.get(bookKey(t.bookId, kind, sha));
      if (o) rows.push({ kind, sha256: sha, bytes: o.bytes });
      else missing.push(sha);
    }
    if (missing.length) return { reason: 'missing', missing };
    const weight = rows.reduce((n, f) => n + f.bytes, t.manifest.bytes);
    if (weight > this.config.maxBytes) throw new UserError(bookWeightError(weight, this.config.maxBytes));

    const { manifest, hash } = await this.published(t.manifest.manifest, build.hash);
    const json = Buffer.from(JSON.stringify(manifest));
    const cover = await this.files.readBuffer(
      bookKey(t.bookId, 'texture', t.manifest.manifest.textures.pages[0]!.full),
    );
    if (!cover) return { reason: 'missing', missing: [t.manifest.manifest.textures.pages[0]!.full] };
    const og = await ogImage(cover, ogBackground(manifest.presentation));
    await this.files.put(bookKey(t.bookId, 'manifest', hash), json, BOOK_FILE_TYPES.manifest.type);
    await this.files.put(bookKey(t.bookId, 'og', hash), og, BOOK_FILE_TYPES.og.type);
    rows.push({ kind: 'manifest', sha256: hash, bytes: json.length }, { kind: 'og', sha256: hash, bytes: og.length });

    const r = await this.store.commit(
      {
        bookId: t.bookId,
        ownerId: t.accountId,
        name: t.name,
        title: manifest.title,
        lang: manifest.lang,
        buildHash: hash,
        pages: manifest.textures.pages.length,
        files: rows,
      },
      new Date(Date.now() + this.config.lifetimeMs),
      this.config.bookLimit,
    );
    if (r === 'taken') return { reason: 'taken' };
    if (r === 'quota') throw new UserError(bookQuotaError(this.config.bookLimit));
    if (r === 'owner') throw new UserError(BOOK_ERRORS.owner);
    this.tickets.done(ticket);
    const kept = new Set(rows.map(f => bookKey(t.bookId, f.kind, f.sha256)));
    const old = r.previous
      .map(f => ({ key: bookKey(t.bookId, f.kind, f.sha256), bytes: f.bytes }))
      .filter(f => !kept.has(f.key));
    if (old.length) await this.files.remove(this.log, old).catch(() => 0);
    this.log.log(`« ${r.row.name} » publié (${r.row.pages} pages, ${(r.row.bytes / 1024 / 1024).toFixed(1)} Mo)`);
    return bookOnline(this.config, r.row);
  }

  /** The manifest as served: each file at its address under the book, the build hash for the server's reader. */
  private async published(m: BookManifest, readerHash: string) {
    const mapped = mapManifestFiles(m, (sha, kind) => `f/${sha}.${BOOK_FILE_TYPES[kind].ext}`);
    const hash = await bookBuildHash(mapped, readerHash);
    return { manifest: { ...mapped, build: { ...mapped.build, hash } }, hash };
  }
}
