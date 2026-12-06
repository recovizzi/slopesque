// Admin commands: the stats and the upkeep (media:stats, purge:run, services:check).
import { sql } from 'drizzle-orm';
import { RETENTION } from '@slopesque/shared';
import { CacheService } from '../cache/cache.service.js';
import { purgeProposals } from '../activities/proposals/proposal-store.js';
import { ChatService } from '../chat/chat.service.js';
import { MediaService } from '../media/media.service.js';
import { StorageService } from '../storage/storage.service.js';
import type { Command } from './context.js';

export const opsCommands: Record<string, Command> = {
  'media:stats': async ({ app, db }) => {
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
  'purge:run': async ({ app, db, log }) => {
    const n = await app.get(ChatService).purge(),
      props = await purgeProposals(db, new Date(Date.now() - RETENTION.proposals)),
      pics = await app.get(MediaService).sweep();
    await log(null, { messages: n, proposals: props, pictures: pics });
    console.log(`Purge : ${n} message(s), ${props} proposition(s), ${pics} image(s) supprimé(s).`);
  },
  'services:check': async ({ app }) => {
    const cache = app.get(CacheService),
      storage = app.get(StorageService);
    await cache.onModuleInit();
    const s3 = await storage.check(),
      u = await storage.usage();
    const gifKeys = ['KLIPY_API_KEY', 'GIPHY_API_KEY', 'KLIPY_API_KEY_WITH_AD'].filter(k => process.env[k]).join(', ');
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
};
