// The server's background jobs, started once the application is up and never by the console (whose commands start
// the same modules): RustFS checked at start (its buckets made when missing) and its room watched every hour; the
// retention's pass at start and every hour.
import { Injectable, Logger, type OnApplicationBootstrap, type OnModuleDestroy } from '@nestjs/common';
import { HOUR } from '@slopesque/shared';
import { startupStep } from '../startup.js';
import { StorageService } from '../storage/storage.service.js';
import { Retention } from './retention.service.js';

/** The first look at the room taken, once the server has settled. */
const FIRST_WATCH_MS = 30_000;

@Injectable()
export class Upkeep implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly log = new Logger('Upkeep');
  private readonly timers: NodeJS.Timeout[] = [];

  constructor(
    private readonly storage: StorageService,
    private readonly retention: Retention,
  ) {}

  async onApplicationBootstrap() {
    if (await startupStep('RustFS (S3_ENDPOINT)', () => this.storage.start())) {
      this.timers.push(setTimeout(() => void this.storage.watch(), FIRST_WATCH_MS).unref());
      this.timers.push(setInterval(() => void this.storage.watch(), HOUR).unref());
    }
    void this.purge();
    this.timers.push(setInterval(() => void this.purge(), HOUR).unref());
  }
  /** The retention's pass, from a timer: a failure is logged, never thrown (the timers' rule). */
  private async purge() {
    try {
      await this.retention.run();
    } catch (e) {
      const error = e instanceof Error ? e : new Error(String(e));
      this.log.error(`retention failed: ${error.message}`, error.stack);
    }
  }
  onModuleDestroy() {
    for (const t of this.timers) clearTimeout(t); // clears an interval as well
  }
}
