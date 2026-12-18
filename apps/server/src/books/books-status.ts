// The state of the publication (external-services, T-189): `off` without BOOKS_PUBLIC_URL, `down` when the books'
// bucket cannot be reached or the server has no reader, `ok` otherwise — what /api/health, `services:check` and a
// ticket's refusal say.
import { Injectable } from '@nestjs/common';
import { StorageService, type StorageState } from '../storage/storage.service.js';
import { BookReader } from './book-reader.js';
import { BooksConfig } from './books-config.js';

export type BooksState = 'ok' | 'down' | 'off';

/** What the console says of the publication's state (`services:check`, `books:stats`). */
export const booksStateLine = (state: BooksState) =>
  state === 'off'
    ? 'non configuré : publication désactivée'
    : state === 'ok'
      ? 'configuré'
      : 'configuré, indisponible (stockage ou lecteur)';

@Injectable()
export class BooksStatus {
  constructor(
    private readonly config: BooksConfig,
    private readonly reader: BookReader,
    private readonly storage: StorageService,
  ) {}

  /** The state; `storage` is the storage's, when the caller has just read it (no second reading). */
  async state(storage?: StorageState): Promise<BooksState> {
    if (!this.config.enabled) return 'off';
    if (!this.reader.build) return 'down';
    return (storage ?? (await this.storage.check())) === 'ok' ? 'ok' : 'down';
  }
}
