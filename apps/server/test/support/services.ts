// The services of the integration tests: never the development ones. The database is the configured one's name with
// `_test` (DATABASE_URL `…/slopesque` → `…/slopesque_test`, made and migrated by global-setup.ts); Redis is the
// database TEST_REDIS_DB names, or the one REDIS_URL already names when it is not 0 (a run already set apart, such as
// a worktree's), else 1. Imported first by the harness: the environment of this process — so of every server it
// starts and every console — says them, and a second reading (a test worker after the global setup) gives the same.
import { loadEnv } from '../../src/config/env.js';
import { testDatabaseUrl, testRedisUrl } from './service-urls.js';

/** The configuration as the developer has it (the repository's .env in development). */
const configured = loadEnv();
/** The database named by DATABASE_URL, where the test database is made. */
export const CONFIGURED_DATABASE_URL = configured.DATABASE_URL;
export const TEST_DATABASE_URL = testDatabaseUrl(configured.DATABASE_URL);
export const TEST_REDIS_URL = testRedisUrl(configured.REDIS_URL, process.env.TEST_REDIS_DB || undefined);

process.env.DATABASE_URL = TEST_DATABASE_URL;
if (TEST_REDIS_URL) process.env.REDIS_URL = TEST_REDIS_URL;
