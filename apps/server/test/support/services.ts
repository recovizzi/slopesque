// The services of the integration tests: never the development ones. The database is the configured one's name with
// `_test` (DATABASE_URL `…/slopesque` → `…/slopesque_test`, made and migrated by global-setup.ts); Redis is the
// database TEST_REDIS_DB names, or the one REDIS_URL already names when it is not 0 (a run already set apart, such as
// a worktree's), else 1. Imported first by the harness: the environment of this process — so of every server it
// starts and every console — says them, and a second reading (a test worker after the global setup) gives the same.
import { loadEnv } from '../../src/config/env.js';
import { testBucket, testDatabaseUrl, testRedisUrl } from './service-urls.js';

/** The configuration as the developer has it (the repository's .env in development). */
const configured = loadEnv();
/** The database named by DATABASE_URL, where the test database is made. */
export const CONFIGURED_DATABASE_URL = configured.DATABASE_URL;
export const TEST_DATABASE_URL = testDatabaseUrl(configured.DATABASE_URL);
export const TEST_REDIS_URL = testRedisUrl(configured.REDIS_URL, process.env.TEST_REDIS_DB || undefined);
/** The storage the tests' servers use (the configured one, its buckets suffixed `-test`): what a test reads of the
 *  books' bucket. */
export const CONFIGURED_STORAGE = {
  endpoint: configured.S3_ENDPOINT,
  region: configured.S3_REGION,
  accessKey: configured.S3_ACCESS_KEY,
  secretKey: configured.S3_SECRET_KEY,
  booksBucket: testBucket(configured.S3_BUCKET_BOOKS),
};

process.env.DATABASE_URL = TEST_DATABASE_URL;
process.env.S3_BUCKET_CHAT = testBucket(configured.S3_BUCKET_CHAT);
process.env.S3_BUCKET_DURABLE = testBucket(configured.S3_BUCKET_DURABLE);
process.env.S3_BUCKET_BOOKS = CONFIGURED_STORAGE.booksBucket;
if (TEST_REDIS_URL) process.env.REDIS_URL = TEST_REDIS_URL;
