// Once per run of the integration project: in CI an unreachable database is an error (the tests that need it would be
// skipped and the run green); elsewhere one warning says why they are skipped.
import { dbUp } from './server.js';

export default function setup() {
  if (dbUp) return;
  const message = 'The database named by DATABASE_URL does not answer: the integration tests are skipped.';
  if (process.env.CI) throw new Error(message);
  console.warn(`\n${message} (pnpm services:up)\n`);
}
