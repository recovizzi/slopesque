// The publication's configuration (add-book-app, T-188), read once: whether the server publishes books (BOOKS_PUBLIC_URL
// given), the books' origin and host, how long a book stays online, its weight at most, the books per account, and
// what `hello` says of it. The domain lives in the environment only, never in the repository.
import { Inject, Injectable } from '@nestjs/common';
import { booksHost, DAY, type BookHosting } from '@slopesque/shared';
import { ENV, type Env } from '../config/config.module.js';

@Injectable()
export class BooksConfig {
  /** The books' origin (`https://<domain>`), null when the server publishes none. */
  readonly origin: string | null;
  /** The books' host as a request's `Host` is compared with it. */
  readonly host: string | null;
  private readonly protocol: string;
  readonly lifetimeMs: number;
  readonly maxBytes: number;
  readonly bookLimit: number;
  /** An abandoned upload's files wait this long for a retry before the sweep. */
  readonly keepMs: number;
  /** Where the upload's HTTP routes are, on the API's origin. */
  readonly uploadUrl: string;

  constructor(@Inject(ENV) private readonly env: Env) {
    this.origin = env.BOOKS_PUBLIC_URL === null ? null : new URL(env.BOOKS_PUBLIC_URL).origin;
    this.protocol = this.origin === null ? '' : new URL(this.origin).protocol;
    this.host = booksHost(env);
    this.lifetimeMs = env.BOOKS_TTL_DAYS * DAY;
    this.maxBytes = env.BOOKS_MAX_MB * 1024 * 1024;
    this.bookLimit = env.BOOKS_PER_ACCOUNT;
    this.keepMs = env.BOOKS_UPLOAD_KEEP_MS;
    this.uploadUrl = `${env.PUBLIC_URL.replace(/\/+$/, '')}/api/books/upload`;
  }

  get enabled() {
    return this.origin !== null;
  }
  get lifetimeDays() {
    return this.env.BOOKS_TTL_DAYS;
  }

  /** What `hello` says (null: no books on this server). */
  hosting(): BookHosting | null {
    if (this.origin === null) return null;
    return { origin: this.origin, lifetimeDays: this.lifetimeDays, maxBytes: this.maxBytes, bookLimit: this.bookLimit };
  }

  /** A book's public address. */
  url(name: string) {
    return `${this.origin ?? ''}/${name}/`;
  }

  /** The books host's own address: its home book. */
  get homeUrl() {
    return `${this.origin ?? ''}/`;
  }

  /** Whether a request's `Host` is the books' (its scheme's default port ignored, as browsers send it). */
  isBooksHost(header: string | string[] | undefined) {
    if (this.host === null || typeof header !== 'string' || !header) return false;
    try {
      return new URL(`${this.protocol}//${header}`).host.toLowerCase() === this.host;
    } catch {
      return false;
    }
  }
}
