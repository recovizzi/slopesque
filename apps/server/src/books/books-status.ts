// The state of the publication (external-services, T-189): `off` without BOOKS_PUBLIC_URL, `down` when the books'
// bucket cannot be reached or the server has no reader, `ok` otherwise — what /api/health, `services:check` and a
// ticket's refusal say.
import { Injectable } from '@nestjs/common';
import { StorageService } from '../storage/storage.service.js';
import { BookReader } from './book-reader.js';
import { BooksConfig } from './books-config.js';

export type BooksState = 'ok' | 'down' | 'off';

@Injectable()
export class BooksStatus {
  constructor(
    private readonly config: BooksConfig,
    private readonly reader: BookReader,
    private readonly storage: StorageService,
  ) {}

  async state(): Promise<BooksState> {
    if (!this.config.enabled) return 'off';
    if (!this.reader.build) return 'down';
    return (await this.storage.check()) === 'ok' ? 'ok' : 'down';
  }
}
