// The upload tickets of the books (T-184), in memory as the pictures' are: given over the WebSocket — the account's
// code never goes in an HTTP request —, valid 15 minutes for one book and one account, for every request of that
// upload (its manifest, its files, its commit). A book drawn at a first ticket and not yet online is a draft: its
// account keeps it for a retry as long as its files wait (BOOKS_UPLOAD_KEEP_MS), so that only what is missing goes
// again. A clock may be given (the tests').
import { randomBytes } from 'node:crypto';
import { BOOK_UPLOAD } from '@slopesque/shared';
import type { BookManifest, ManifestFileKind } from '@slopesque/book';

/** An upload's ticket as the server keeps it. */
export interface UploadTicket {
  accountId: string;
  bookId: string;
  name: string;
  until: number;
  /** The manifest sent and checked (its files by fingerprint), once sent. */
  manifest: {
    manifest: BookManifest;
    files: Map<string, ManifestFileKind>;
    bytes: number;
    /** The bytes counted so far: the manifest, the files of the manifest already stored, each file received. */
    received: number;
    /** The files of the manifest already counted (stored before, or received). */
    counted: Set<string>;
  } | null;
}

export class BookTickets {
  private readonly tickets = new Map<string, UploadTicket>();
  private readonly drafts = new Map<string, { accountId: string; until: number }>();

  constructor(
    private readonly keepMs: number,
    private readonly now: () => number = Date.now,
    private readonly ticketMs: number = BOOK_UPLOAD.ticketMs,
  ) {}

  /** A new ticket for this upload. */
  give(accountId: string, bookId: string, name: string): string {
    this.sweep();
    const t = randomBytes(24).toString('base64url');
    this.tickets.set(t, { accountId, bookId, name, until: this.now() + this.ticketMs, manifest: null });
    this.drafts.set(bookId, { accountId, until: this.now() + this.keepMs });
    return t;
  }

  /** The ticket, while valid (null: unknown or expired). */
  get(ticket: string): UploadTicket | null {
    const t = this.tickets.get(ticket);
    return t && t.until > this.now() ? t : null;
  }

  /** A used ticket: the book is online, its draft done. */
  done(ticket: string) {
    const t = this.tickets.get(ticket);
    this.tickets.delete(ticket);
    if (t) this.drafts.delete(t.bookId);
  }

  /** Who drew this book not yet online (null: nobody, or long ago). */
  draftOwner(bookId: string): string | null {
    const d = this.drafts.get(bookId);
    return d && d.until > this.now() ? d.accountId : null;
  }

  private sweep() {
    const now = this.now();
    for (const [k, v] of this.tickets) if (v.until <= now) this.tickets.delete(k);
    for (const [k, v] of this.drafts) if (v.until <= now) this.drafts.delete(k);
  }
}
