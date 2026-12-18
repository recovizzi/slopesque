// RustFS through its S3 API: pictures and published books (external-services). Not required: without it, sending a
// picture answers « Images indisponibles pour le moment », publishing a book « Publication indisponible pour le
// moment », and the rest works. The buckets are made at the server's start if missing (Upkeep), or at the first check
// that finds them so.
import { Inject, Injectable, Logger } from '@nestjs/common';
import { CreateBucketCommand, HeadBucketCommand, S3Client } from '@aws-sdk/client-s3';
import { sql } from 'drizzle-orm';
import { STORAGE } from '@slopesque/shared';
import { ENV, type Env } from '../config/config.module.js';
import { DB, type Db } from '../db/db.module.js';

export type StorageState = 'ok' | 'down' | 'off';
interface Usage {
  usedBytes: number;
  quotaBytes: number;
  ratio: number;
  level: 'ok' | 'warn' | 'full';
}

@Injectable()
export class StorageService {
  private readonly log = new Logger('RustFS');
  readonly s3: S3Client | null;
  private reachable = false;

  constructor(
    @Inject(ENV) private readonly env: Env,
    @Inject(DB) private readonly db: Db,
  ) {
    this.s3 =
      env.S3_ENDPOINT && env.S3_ACCESS_KEY && env.S3_SECRET_KEY
        ? new S3Client({
            endpoint: env.S3_ENDPOINT,
            region: env.S3_REGION,
            forcePathStyle: true,
            credentials: { accessKeyId: env.S3_ACCESS_KEY, secretAccessKey: env.S3_SECRET_KEY }, // gitleaks:allow (read from the environment)
            maxAttempts: 2,
            // a RustFS that takes the connection and never answers is « down », not a start that hangs
            requestHandler: { connectionTimeout: 5_000, requestTimeout: 15_000 },
          })
        : null;
  }

  get buckets() {
    return { durable: this.env.S3_BUCKET_DURABLE, chat: this.env.S3_BUCKET_CHAT, books: this.env.S3_BUCKET_BOOKS };
  }

  /** At the server's start (Upkeep): RustFS checked, its buckets made when missing; whether it is configured (its room
   *  is then watched). The console never runs it: a command does not write to RustFS unless it is its job. */
  async start() {
    if (!this.s3) {
      this.log.warn('non configuré : images indisponibles');
      return false;
    }
    await this.check();
    if (!this.reachable) this.log.warn('injoignable : images indisponibles, nouvel essai à chaque contrôle de santé');
    return true;
  }

  /** The place taken: a warning in the log from 90 % (the admin cleans up before the refusals at 98 %). */
  async watch() {
    try {
      const u = await this.usage(),
        pct = `${(u.ratio * 100).toFixed(1)} %`;
      if (u.level === 'full')
        this.log.error(
          `place pleine (${pct}) : les nouvelles images sont refusées. Fais du ménage : admin media:stats, puis media:delete ou purge:run (voir ADMIN.md).`,
        );
      else if (u.level === 'warn')
        this.log.warn(
          `place presque pleine (${pct}) : fais du ménage avant le refus des images à 98 % (admin media:stats, voir ADMIN.md).`,
        );
    } catch {
      /* RustFS down: said by its own checks */
    }
  }

  /** Can we reach RustFS (and are the buckets there)? Makes them when missing. */
  async check(): Promise<StorageState> {
    if (!this.s3) return 'off';
    try {
      for (const b of Object.values(this.buckets)) {
        try {
          await this.s3.send(new HeadBucketCommand({ Bucket: b }));
        } catch (e) {
          if ((e as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode !== 404) throw e;
          await this.s3.send(new CreateBucketCommand({ Bucket: b }));
          this.log.log(`compartiment ${b} créé`);
        }
      }
      if (!this.reachable) this.log.log('connecté');
      this.reachable = true;
    } catch {
      this.reachable = false;
    }
    return this.reachable ? 'ok' : 'down';
  }

  /** Room taken by Postgres, the stored pictures and the published books, against STORAGE_QUOTA_GB (data-retention,
   *  Place disponible; media-storage, Compartiment des livres publiés). */
  async usage(): Promise<Usage> {
    const [row] = await this.db.execute<{ db: string; files: string | null; books: string | null }>(
      sql`select pg_database_size(current_database())::text as db,
        (select sum(bytes + coalesce(full_bytes, 0))::text from media) as files,
        (select sum(bytes)::text from books) as books`,
    );
    const usedBytes = Number(row?.db ?? 0) + Number(row?.files ?? 0) + Number(row?.books ?? 0),
      quotaBytes = this.env.STORAGE_QUOTA_GB * 1024 ** 3;
    const ratio = usedBytes / quotaBytes;
    return {
      usedBytes,
      quotaBytes,
      ratio,
      level: ratio >= STORAGE.refuseRatio ? 'full' : ratio >= STORAGE.warnRatio ? 'warn' : 'ok',
    };
  }
}
