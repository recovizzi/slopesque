// The tests' services named from the configured ones (services.ts applies them): pure, tested in test/core.

/** The database of the tests for a configured one: its name with `_test` (unchanged when it already has it). */
export function testDatabaseUrl(configured: string) {
  const u = new URL(configured),
    name = decodeURIComponent(u.pathname.slice(1)) || 'postgres';
  if (!/^[\w-]+$/.test(name)) throw new Error(`DATABASE_URL: a database name of letters, digits, _ and - (${name})`);
  u.pathname = `/${name.endsWith('_test') ? name : `${name}_test`}`;
  return u.toString();
}

/** The Redis of the tests for a configured one (null: none configured): the database `testDb` (TEST_REDIS_DB) when
 *  given, else the one it names when it is not 0, else 1 — never the database 0 of development. */
export function testRedisUrl(configured: string | null, testDb?: string) {
  if (!configured) return null;
  const u = new URL(configured),
    named = Number(u.pathname.slice(1) || 0);
  if (testDb !== undefined && !/^[1-9]\d*$/.test(testDb))
    throw new Error(`TEST_REDIS_DB: a Redis database other than 0 (${testDb})`);
  u.pathname = `/${testDb ?? (named > 0 ? named : 1)}`;
  return u.toString();
}

/** The bucket of the tests for a configured one: its name with `-test` (unchanged when it already has it), so a
 *  sweep of the tests never lists the development's objects. The server creates it at its start. */
export function testBucket(configured: string) {
  return configured.endsWith('-test') ? configured : `${configured}-test`;
}
