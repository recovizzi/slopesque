// @ts-check
// `pnpm doctor`: what works, what runs degraded, what to do — service by service, key by key (repo-and-secrets).
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import net from 'node:net';
import { join } from 'node:path';
import { ROOT, readEnv } from './env.mjs';

const { env, file } = readEnv();
/** @type {string[][]} */
const rows = [];
/** @param {string} what @param {string} [note] */
const ok = (what, note = '') => rows.push(['✓', what, note]);
/** @param {string} what @param {string} note */
const warn = (what, note) => rows.push(['⚠', what, note]);
/** @param {string} what @param {string} note */
const bad = (what, note) => rows.push(['✗', what, note]);
/** @param {string} url */
const port = url =>
  new Promise(res => {
    try {
      const u = new URL(url),
        s = net.connect({
          host: u.hostname,
          port: Number(u.port) || (u.protocol === 'https:' ? 443 : 80),
          timeout: 1500,
        });
      s.on('connect', () => {
        s.destroy();
        res(true);
      })
        .on('error', () => res(false))
        .on('timeout', () => {
          s.destroy();
          res(false);
        });
    } catch {
      res(false);
    }
  });

if (file.endsWith('.example')) warn('Configuration', '.env absent : valeurs de .env.example (développement)');
else ok('Configuration', '.env');
if (spawnSync('docker', ['info'], { stdio: 'ignore' }).status === 0) ok('Docker');
else bad('Docker', 'ne répond pas : lance Docker');
if (await port(env.DATABASE_URL.replace(/^postgres(ql)?:/, 'http:'))) ok('Postgres', 'joignable');
else bad('Postgres', 'injoignable : `pnpm services:up` (indispensable)');
if (!env.REDIS_URL) warn('Redis', 'non configuré : pas de cache');
else if (await port(env.REDIS_URL.replace(/^redis:/, 'http:'))) ok('Redis', 'joignable');
else warn('Redis', 'injoignable : pas de cache (mode dégradé)');
if (!env.S3_ENDPOINT) warn('RustFS', 'non configuré : images indisponibles');
else if (await port(env.S3_ENDPOINT)) ok('RustFS', 'joignable');
else warn('RustFS', 'injoignable : images indisponibles');

/** @typedef {{ protocol?: number, storage?: any, services?: { books?: string } }} Health */
/** @type {Health | null} */
let health = /** @type {Health | null} */ (null);
try {
  health = /** @type {Health} */ (
    await (await fetch(`http://localhost:${env.PORT}/api/health`, { signal: AbortSignal.timeout(1500) })).json()
  );
} catch {
  /* not running */
}
if (health) {
  ok('Serveur', `répond sur le port ${env.PORT} (protocole ${health.protocol})`);
  const u = health.storage;
  if (u) {
    const pct = `${(u.ratio * 100).toFixed(1)} % de ${(u.quotaBytes / 1024 ** 3).toFixed(0)} Go`;
    if (u.level === 'ok') ok('Place', pct);
    else if (u.level === 'warn') warn('Place', `${pct} : bientôt plein`);
    else bad('Place', `${pct} : envois d'images refusés`);
  }
} else warn('Serveur', `ne répond pas sur le port ${env.PORT} (lance \`pnpm dev\`)`);

// the books' domain is never written here: configured or not (add-book-app)
if (!env.BOOKS_PUBLIC_URL) warn('Livres publiés', 'non configuré : publication désactivée');
else if (health?.services?.books === 'down')
  warn('Livres publiés', 'configuré, indisponible : stockage injoignable ou lecteur absent (packages/book-reader)');
else ok('Livres publiés', 'configuré');
if (env.KLIPY_API_KEY || env.GIPHY_API_KEY)
  ok('GIF', [env.KLIPY_API_KEY && 'KLIPY', env.GIPHY_API_KEY && 'GIPHY'].filter(Boolean).join(' + '));
else warn('GIF', 'aucune clé : la fenêtre GIF le dit (voir MANQUES.md)');
const insecure = !/^https:/.test(env.PUBLIC_URL) && !/\/\/(localhost|127\.)/.test(env.PUBLIC_URL);
if (insecure) warn('Chiffrement', `${env.PUBLIC_URL} : connexion non chiffrée`);
else ok('Chiffrement', /^https:/.test(env.PUBLIC_URL) ? 'https' : 'local (pas besoin)');
if (env.NODE_ENV !== 'production' && !/^https?:\/\/(localhost|127\.|\[::1\])/.test(env.PUBLIC_URL))
  warn('PUBLIC_URL', "adresse publique en développement : les envois d'images y partent et sont refusés (403)");
warn('Sauvegardes', 'aucune : une base, un disque ou un salon supprimés ne se récupèrent pas');
if (env.WEB_EXT_API_KEY && env.WEB_EXT_API_SECRET) ok('Signature Firefox', 'clés AMO en local');
else warn('Signature Firefox', 'clés AMO absentes en local (la CI a les siennes, voir MANQUES.md)');
if (existsSync(env.CHROME_CRX_KEY_FILE || join(ROOT, 'slopesque-crx.pem'))) ok('Clé CRX', 'présente en local');
else warn('Clé CRX', 'absente en local : pas de .crx signé hors CI');

const w = Math.max(...rows.map(r => r[1].length));
console.log(rows.map(([s, what, note]) => `${s} ${what.padEnd(w)}  ${note}`).join('\n'));
if (existsSync(join(ROOT, 'MANQUES.md'))) console.log('\nActions en attente : MANQUES.md');
process.exit(rows.some(r => r[0] === '✗') ? 1 : 0);
