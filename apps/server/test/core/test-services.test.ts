// The tests' own services (support/services.ts): a database and a Redis apart from development's, named the same way
// at each reading; and no test reaches the configuration's database by itself (loadEnv in a test reads the developer's).
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { testBucket, testDatabaseUrl, testRedisUrl } from '../support/service-urls.js';
import { CONFIGURED_STORAGE } from '../support/services.js';

const TESTS = fileURLToPath(new URL('..', import.meta.url));

describe("the tests' services", () => {
  it('the database: the configured name with _test, the same when read again', () => {
    const url = testDatabaseUrl('postgres://u:p@localhost:23432/slopesque');
    expect(url).toBe('postgres://u:p@localhost:23432/slopesque_test');
    expect(testDatabaseUrl(url)).toBe(url);
    expect(testDatabaseUrl('postgres://u:p@h:1/slq_a4x')).toBe('postgres://u:p@h:1/slq_a4x_test');
    expect(() => testDatabaseUrl('postgres://u:p@h:1/a%22b')).toThrow(/letters, digits/);
  });

  it('Redis: TEST_REDIS_DB, else the database REDIS_URL names when not 0, else 1; never 0', () => {
    expect(testRedisUrl('redis://localhost:23379')).toBe('redis://localhost:23379/1');
    expect(testRedisUrl('redis://localhost:23379/0')).toBe('redis://localhost:23379/1');
    expect(testRedisUrl('redis://localhost:23379/11')).toBe('redis://localhost:23379/11'); // a run set apart
    expect(testRedisUrl('redis://localhost:23379/11', '4')).toBe('redis://localhost:23379/4');
    expect(testRedisUrl('redis://localhost:23379', '4')).toBe('redis://localhost:23379/4');
    expect(() => testRedisUrl('redis://localhost:23379', '0')).toThrow(/other than 0/);
    expect(testRedisUrl(null)).toBeNull();
    const once = testRedisUrl('redis://localhost:23379')!;
    expect(testRedisUrl(once)).toBe(once);
  });

  it('the buckets: the configured name with -test, never the development one', () => {
    expect(testBucket('slopesque-books')).toBe('slopesque-books-test');
    expect(testBucket('slopesque-books-test')).toBe('slopesque-books-test');
    for (const name of ['S3_BUCKET_CHAT', 'S3_BUCKET_DURABLE', 'S3_BUCKET_BOOKS'])
      expect(process.env[name], name).toMatch(/-test$/);
    expect(CONFIGURED_STORAGE.booksBucket).toBe(process.env.S3_BUCKET_BOOKS);
  });

  it('no test reads the configuration for its services but support/services.ts', () => {
    const files = (dir: string): string[] =>
      readdirSync(dir, { withFileTypes: true }).flatMap(d =>
        d.isDirectory() ? files(join(dir, d.name)) : /\.ts$/.test(d.name) ? [join(dir, d.name)] : [],
      );
    const readers = files(TESTS)
      .filter(f => /\bloadEnv\s*\(/.test(readFileSync(f, 'utf8')))
      .map(f => relative(TESTS, f));
    expect(readers).toEqual(['support/services.ts']);
  });
});
