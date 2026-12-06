// A statement run on the suite's own database (the server's DATABASE_URL, as the tools read it), through the
// development Postgres container: how a suite makes 15 minutes pass without waiting. Null where it cannot (the
// production stack's database is inside its own compose).
import { execFileSync } from 'node:child_process';
import { STACK } from '../lib.mjs';
import { readEnv } from '../../../tools/env.mjs';

const CONTAINER = process.env.E2E_PG_CONTAINER ?? 'slopesque-dev-postgres-1';

export function sql(statement) {
  if (STACK) return null;
  const url = new URL(readEnv().env.DATABASE_URL);
  return execFileSync(
    'docker',
    [
      'exec',
      CONTAINER,
      'psql',
      '-U',
      decodeURIComponent(url.username),
      '-d',
      url.pathname.slice(1),
      '-tA',
      '-c',
      statement,
    ],
    { encoding: 'utf8' },
  );
}
