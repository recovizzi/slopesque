// GET /api/health: the state of each service (external-services), the storage room, the versions.
import { Controller, Get, Inject } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import { isInsecureUrl, PROTOCOL_VERSION } from '@slopesque/shared';
import { ENV, type Env } from '../config/config.module.js';
import { DB, type Db } from '../db/db.module.js';
import { CacheService } from '../cache/cache.service.js';
import { configuredGifKeys } from './gif-keys.js';
import { StorageService } from '../storage/storage.service.js';
import { BooksStatus } from '../books/books-status.js';

@Controller('api/health')
export class HealthController {
  constructor(
    @Inject(ENV) private readonly env: Env,
    @Inject(DB) private readonly db: Db,
    private readonly cache: CacheService,
    private readonly storage: StorageService,
    private readonly books: BooksStatus,
  ) {}

  @Get()
  async health() {
    let postgres: 'ok' | 'down' = 'ok';
    try {
      await this.db.execute(sql`select 1`);
    } catch {
      postgres = 'down';
    }
    const usage = postgres === 'ok' ? await this.storage.usage().catch(() => null) : null;
    const storage = await this.storage.check();
    const gifs = configuredGifKeys(this.env).length ? 'configured' : 'off';
    return {
      status: postgres === 'ok' ? 'ok' : 'down',
      protocol: PROTOCOL_VERSION,
      insecure: isInsecureUrl(this.env.PUBLIC_URL),
      services: {
        postgres,
        redis: this.cache.state,
        storage,
        gifs,
        books: await this.books.state(storage),
      },
      storage: usage,
      backups: 'none',
    };
  }
}
