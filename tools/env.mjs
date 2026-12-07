// @ts-check
// The configuration the tools see: .env, else .env.example (as the server in development).
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export const ROOT = join(import.meta.dirname, '..');
/** @returns {{ env: Record<string, string>, file: string }} the configuration and the file it comes from */
export function readEnv() {
  const file = [join(ROOT, '.env'), join(ROOT, '.env.example')].find(f => existsSync(f));
  if (!file) throw new Error('no .env nor .env.example at the root of the repository');
  /** @type {Record<string, string>} */
  const env = {};
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m) env[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
  }
  const given = Object.entries(process.env).filter(
    /** @returns {e is [string, string]} */ e => e[0] in env && e[1] !== undefined,
  );
  return { env: { ...env, ...Object.fromEntries(given) }, file };
}
