// Once per run of the integration project: the tests' database (services.ts: the configured one's name with `_test`)
// made when missing and migrated, so that no test writes to the development one. In CI an unreachable Postgres is an
// error (the tests that need it would be skipped and the run green); elsewhere one warning says why they are skipped.
import postgres from 'postgres';
import { runMigrations } from '../../src/db/migrate.js';
import { CONFIGURED_DATABASE_URL, TEST_DATABASE_URL, TEST_REDIS_URL } from './services.js';
import { dbUp } from './server.js';

/** Made from the configured database (its owner makes it: in development and in CI, Postgres's own user). */
async function makeDatabase() {
  const name = decodeURIComponent(new URL(TEST_DATABASE_URL).pathname.slice(1));
  if (TEST_DATABASE_URL === CONFIGURED_DATABASE_URL) return; // a worker's second reading: already the tests'
  const sql = postgres(CONFIGURED_DATABASE_URL, { max: 1, onnotice: () => {} });
  try {
    if ((await sql`select 1 from pg_database where datname = ${name}`).length) return;
    await sql.unsafe(`create database "${name}"`); // services.ts allows letters, digits, _ and - only
  } catch (e) {
    // made meanwhile by another run (42P04, or the catalogue's unique index)
    if (!['42P04', '23505'].includes((e as { code?: string }).code ?? '')) throw e;
  } finally {
    await sql.end();
  }
}

export default async function setup() {
  if (!dbUp) {
    const message = 'The database named by DATABASE_URL does not answer: the integration tests are skipped.';
    if (process.env.CI) throw new Error(message);
    console.warn(`\n${message} (pnpm services:up)\n`);
    return;
  }
  await makeDatabase();
  await runMigrations(TEST_DATABASE_URL);
  const redis = TEST_REDIS_URL ? `, Redis ${new URL(TEST_REDIS_URL).pathname.slice(1)}` : '';
  console.log(`\nIntegration tests on ${new URL(TEST_DATABASE_URL).pathname.slice(1)}${redis}\n`);
}
