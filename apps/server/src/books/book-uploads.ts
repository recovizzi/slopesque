// A book's upload over HTTP (T-184, T-193, T-195c), each request with its ticket (X-Ticket): the manifest first —
// checked whole, the files it names by fingerprint, what the server lacks answered —, then one file per request (its
// bytes judged, its fingerprint recomputed), then the commit: every file there, the weight within the limit, the
// manifest the server writes (the files' addresses, the build hash for its own reader), the preview picture and the
// cover's thumbnail stored, and the book switched to its new version in one transaction; what Slopesque shows of the
// book then follows it (BookFollow). The files of an abandoned upload wait for a retry,
// then the sweep takes them.
import { Injectable, Logger } from '@nestjs/common';
import { interiorPageCount } from '@slopesque/book';
import { BOOK_ERRORS, BOOK_UPLOAD, bookQuotaError, bookWeightError, type BookCommitResult } from '@slopesque/shared';
import { UserError } from '../errors.js';
import { sha256 } from '../hash.js';
import { checkAudio, checkTexture } from './book-bytes.js';
import { BOOK_FILE_TYPES, BookFiles, bookKey, leftToSweep } from './book-files.js';
import { BookFollow } from './book-follow.js';
import { readManifest, servedManifest } from './book-manifest.js';
import { BookReader } from './book-reader.js';
import { BookStore, type BookFileRow } from './book-store.js';
import { BookTickets, type UploadTicket } from './book-tickets.js';
import { bookOnline } from './book-view.js';
import { BooksConfig } from './books-config.js';
import { coverThumbnail, ogImage } from './og-image.js';

export const UPLOAD_ERRORS = {
  manifestFirst: "Envoie d'abord le manifeste.",
  unexpected: 'Fichier refusé : le manifeste ne le nomme pas.',
  damaged: 'Fichier abîmé : son empreinte ne correspond pas. Réessaie.',
  tooManyFiles: `Livre refusé : plus de ${BOOK_UPLOAD.maxFiles} fichiers.`,
  tooBig: 'Fichier trop gros.',
  unreadable: 'Envoi illisible : réessaie.',
} as const;

/** What a commit gives: the value of the protocol's answer (the book online, or why not). */
type Committed = Extract<BookCommitResult, { ok: true }>['value'];

@Injectable()
export class BookUploads {
  private readonly log = new Logger('Livres');
  private readonly tickets: BookTickets;

  constructor(
    private readonly config: BooksConfig,
    private readonly reader: BookReader,
    private readonly store: BookStore,
    private readonly files: BookFiles,
    private readonly follow: BookFollow,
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

  private ticket(ticket: string): UploadTicket {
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
    const have = await this.stored(t.bookId);
    const counted = new Set<string>();
    let received = body.length;
    for (const [sha, kind] of r.files) {
      const o = have.get(bookKey(t.bookId, kind, sha));
      if (!o) continue;
      counted.add(sha);
      received += o.bytes;
    }
    t.manifest = { manifest: r.manifest, files: r.files, bytes: body.length, received, counted };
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
    const m = t.manifest;
    const fresh = !m.counted.has(sha);
    const total = m.received + (fresh ? body.length : 0);
    if (total > this.config.maxBytes) throw new UserError(bookWeightError(total, this.config.maxBytes));
    // counted before the await: parallel files of one ticket cannot all pass on the same total
    m.received = total;
    m.counted.add(sha);
    try {
      await this.files.put(bookKey(t.bookId, kind, sha), body, BOOK_FILE_TYPES[kind].type);
    } catch (e) {
      if (fresh) {
        m.received -= body.length;
        m.counted.delete(sha);
      }
      throw e;
    }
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

    const { manifest, hash } = await servedManifest(
      t.manifest.manifest,
      (sha, kind) => `f/${sha}.${BOOK_FILE_TYPES[kind].ext}`,
      build.hash,
    );
    const json = Buffer.from(JSON.stringify(manifest));
    const cover = await this.files.readBuffer(
      bookKey(t.bookId, 'texture', t.manifest.manifest.textures.pages[0]!.full),
    );
    if (!cover) return { reason: 'missing', missing: [t.manifest.manifest.textures.pages[0]!.full] };
    const og = await ogImage(cover, manifest.presentation);
    const thumbnail = await coverThumbnail(cover, manifest.presentation);
    await this.files.put(bookKey(t.bookId, 'manifest', hash), json, BOOK_FILE_TYPES.manifest.type);
    await this.files.put(bookKey(t.bookId, 'og', hash), og, BOOK_FILE_TYPES.og.type);
    await this.files.put(bookKey(t.bookId, 'cover', hash), thumbnail, BOOK_FILE_TYPES.cover.type);
    rows.push(
      { kind: 'manifest', sha256: hash, bytes: json.length },
      { kind: 'og', sha256: hash, bytes: og.length },
      { kind: 'cover', sha256: hash, bytes: thumbnail.length },
    );

    const r = await this.store.commit(
      {
        bookId: t.bookId,
        ownerId: t.accountId,
        name: t.name,
        title: manifest.title,
        author: manifest.author,
        lang: manifest.lang,
        buildHash: hash,
        pages: manifest.textures.pages.length,
        interiorPages: interiorPageCount(manifest),
        files: rows,
      },
      new Date(Date.now() + this.config.lifetimeMs),
      this.config.bookLimit,
    );
    if (r === 'taken') return { reason: 'taken' };
    if (r === 'quota') throw new UserError(bookQuotaError(this.config.bookLimit));
    if (r === 'owner') throw new UserError(BOOK_ERRORS.owner);
    this.tickets.done(ticket);
    await this.follow.published(r.row, r.gone);
    const kept = new Set(rows.map(f => bookKey(t.bookId, f.kind, f.sha256)));
    const old = r.previous
      .map(f => ({ key: bookKey(t.bookId, f.kind, f.sha256), bytes: f.bytes }))
      .filter(f => !kept.has(f.key));
    if (old.length)
      await this.files.remove(this.log, old).catch(leftToSweep(this.log, `« ${r.row.name} » (ancienne version)`));
    this.log.log(`« ${r.row.name} » publié (${r.row.pages} pages, ${(r.row.bytes / 1024 / 1024).toFixed(1)} Mo)`);
    return bookOnline(this.config, r.row);
  }
}
