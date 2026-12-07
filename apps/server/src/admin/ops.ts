// Admin commands: the stats and the upkeep (media:stats, purge:run, services:check).
import { sql } from 'drizzle-orm';
import { RETENTION } from '@slopesque/shared';
import { CacheService } from '../cache/cache.service.js';
import { purgeProposals } from '../activities/proposals/proposal-store.js';
import { MessageStore } from '../messages/message-store.service.js';
import { ENV, type Env } from '../config/config.module.js';
import { configuredGifKeys } from '../health/gif-keys.js';
import { MediaService } from '../media/media.service.js';
import { StorageService } from '../storage/storage.service.js';
import { command, type Command } from './context.js';

export const opsCommands: Record<string, Command> = {
  'media:stats': command(
    '',
    'place occupée par usage, images du chat qui expirent dans les 24 h',
    async ({ app, db }) => {
      const rows = await db.execute<{
        usage: string;
        n: number;
        bytes: string;
        soon: number;
      }>(sql`select usage, count(*)::int as n, sum(bytes + coalesce(full_bytes, 0) + coalesce(still_bytes, 0))::text as bytes,
      count(*) filter (where expires_at < now() + interval '24 hours')::int as soon from media group by usage order by usage`);
      const u = await app.get(StorageService).usage();
      for (const r of rows) {
        const soon = r.soon ? `  (${r.soon} expirent dans les 24 h)` : '';
        console.log(
          `${r.usage.padEnd(8)} ${String(r.n).padStart(6)} fichier(s)  ` +
            `${(Number(r.bytes) / 1024 / 1024).toFixed(1).padStart(8)} Mo${soon}`,
        );
      }
      console.log(
        `Total (Postgres + images) : ${(u.usedBytes / 1024 ** 3).toFixed(2)} Go sur ` +
          `${(u.quotaBytes / 1024 ** 3).toFixed(0)} Go (${(u.ratio * 100).toFixed(1)} %). Sauvegardes : aucune.`,
      );
    },
  ),
  'purge:run': command(
    '',
    'lance la purge planifiée tout de suite (messages et propositions de plus de 30 jours, images expirées)',
    async ({ app, db, log }) => {
      const n = await app.get(MessageStore).purge(),
        props = await purgeProposals(db, new Date(Date.now() - RETENTION.proposals)),
        pics = await app.get(MediaService).sweep();
      await log(null, { messages: n, proposals: props, pictures: pics });
      console.log(`Purge : ${n} message(s), ${props} proposition(s), ${pics} image(s) supprimé(s).`);
    },
  ),
  'services:check': command(
    '',
    'état de Postgres, Redis, RustFS, des clés externes et de la place',
    async ({ app }) => {
      const cache = app.get(CacheService),
        storage = app.get(StorageService);
      const s3 = await storage.check(),
        u = await storage.usage();
      const gifKeys = configuredGifKeys(app.get<Env>(ENV)).join(', ');
      const full =
        u.level === 'full'
          ? ' — PLEINE : les images sont refusées, fais du ménage'
          : u.level === 'warn'
            ? ' — attention : plus de 90 %, fais du ménage avant 98 %'
            : '';
      console.log(
        `Postgres : ok\nRedis : ${cache.state}\nRustFS : ${s3}\nGIF : ${gifKeys || 'aucune clé'}\n` +
          `Place : ${(u.ratio * 100).toFixed(1)} % de ${(u.quotaBytes / 1024 ** 3).toFixed(0)} Go${full}\n` +
          'Sauvegardes : aucune',
      );
    },
  ),
};
