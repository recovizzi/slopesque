import { describe, expect, it } from 'vitest';
import { RELEASES_URL } from './constants.js';
import { booksHost, parseEnv } from './env.js';

const base = { CODE_HMAC_SECRET: 'dev-only-code-hmac-secret', DATABASE_URL: 'postgres://u:dev-only-p@h/db' };

describe('parseEnv', () => {
  it('accepts the development values', () => {
    const { env, problems } = parseEnv(base);
    expect(problems).toEqual([]);
    expect(env?.PORT).toBe(23100);
    expect(env?.REDIS_URL).toBeNull();
  });
  it('refuses development secrets, http and no origins in production', () => {
    const { env, problems } = parseEnv({ ...base, NODE_ENV: 'production', PUBLIC_URL: 'http://1.2.3.4:8080' });
    expect(env).toBeNull();
    expect(problems.join('\n')).toMatch(/CODE_HMAC_SECRET/);
    expect(problems.join('\n')).toMatch(/DATABASE_URL/);
    expect(problems.join('\n')).toMatch(/https obligatoire/);
    expect(problems.join('\n')).toMatch(/ALLOWED_ORIGINS/);
  });
  it('allows http in production when ALLOW_INSECURE is set', () => {
    const { problems } = parseEnv({
      CODE_HMAC_SECRET: 'x'.repeat(40),
      DATABASE_URL: 'postgres://u:strong@h/db',
      NODE_ENV: 'production',
      PUBLIC_URL: 'http://1.2.3.4:8080',
      ALLOW_INSECURE: 'true',
      ALLOWED_ORIGINS: 'chrome-extension://abc',
    });
    expect(problems).toEqual([]);
  });
  it('reads the minimum extension version: empty is none (the one engraved at the release), else a version', () => {
    expect(parseEnv({ ...base, MIN_EXTENSION_VERSION: '' }).env?.MIN_EXTENSION_VERSION).toBeNull();
    expect(parseEnv({ ...base, MIN_EXTENSION_VERSION: '0.2.0' }).env?.MIN_EXTENSION_VERSION).toBe('0.2.0');
    expect(parseEnv({ ...base, MIN_EXTENSION_VERSION: 'v0.2' }).problems[0]).toMatch(/^MIN_EXTENSION_VERSION/);
  });
  it('sends an extension to update to the latest release by default, else to the address given', () => {
    expect(parseEnv(base).env?.EXTENSION_DOWNLOAD_URL).toBe(RELEASES_URL);
    expect(parseEnv({ ...base, EXTENSION_DOWNLOAD_URL: 'https://example.test/x' }).env?.EXTENSION_DOWNLOAD_URL).toBe(
      'https://example.test/x',
    );
  });
  it('turns HEIC on by default, off with false', () => {
    expect(parseEnv(base).env?.IMAGES_HEIC).toBe(true);
    expect(parseEnv({ ...base, IMAGES_HEIC: '' }).env?.IMAGES_HEIC).toBe(true);
    expect(parseEnv({ ...base, IMAGES_HEIC: 'false' }).env?.IMAGES_HEIC).toBe(false);
    expect(parseEnv({ ...base, IMAGES_HEIC: '0' }).env?.IMAGES_HEIC).toBe(false);
    expect(parseEnv({ ...base, ALLOW_INSECURE: '' }).env?.ALLOW_INSECURE).toBe(false);
  });
  it('says which variable is wrong', () => {
    const { problems } = parseEnv({ CODE_HMAC_SECRET: 'short', DATABASE_URL: 'mysql://x' });
    expect(problems.some(p => p.startsWith('CODE_HMAC_SECRET'))).toBe(true);
    expect(problems.some(p => p.startsWith('DATABASE_URL'))).toBe(true);
  });
  describe('the published books (add-book-app)', () => {
    const books = (BOOKS_PUBLIC_URL: string, more: Record<string, string> = {}) =>
      parseEnv({ ...base, PUBLIC_URL: 'http://localhost:23100', BOOKS_PUBLIC_URL, ...more });
    it('turns publishing off without BOOKS_PUBLIC_URL, with the defaults of the rest', () => {
      const { env } = parseEnv(base);
      expect(env?.BOOKS_PUBLIC_URL).toBeNull();
      expect(env && booksHost(env)).toBeNull();
      expect(env).toMatchObject({
        S3_BUCKET_BOOKS: 'slopesque-books',
        BOOKS_TTL_DAYS: 30,
        BOOKS_MAX_MB: 60,
        BOOKS_PER_ACCOUNT: 5,
        BOOKS_READER_DIR: null,
        BOOKS_UPLOAD_KEEP_MS: 3_600_000,
      });
    });
    it('takes another host of the same machine in development', () => {
      const { env, problems } = books('http://127.0.0.1:23100');
      expect(problems).toEqual([]);
      expect(env && booksHost(env)).toBe('127.0.0.1:23100');
      expect(booksHost({ BOOKS_PUBLIC_URL: 'https://Books.Test' })).toBe('books.test');
    });
    it('refuses a path, the API’s host, and http in production without ALLOW_INSECURE', () => {
      expect(books('http://127.0.0.1:23100/livres').problems.join()).toMatch(/une origine seule, sans chemin/);
      expect(books('http://localhost:23101').problems).toContain(
        'BOOKS_PUBLIC_URL doit être un autre domaine que PUBLIC_URL',
      );
      expect(books('ftp://books.test').problems.join()).toMatch(/^BOOKS_PUBLIC_URL/);
      expect(books('pas une adresse').problems.join()).toMatch(/^BOOKS_PUBLIC_URL/);
      const prod = {
        NODE_ENV: 'production',
        CODE_HMAC_SECRET: 'x'.repeat(40),
        DATABASE_URL: 'postgres://u:strong@h/db',
        PUBLIC_URL: 'https://slopesque.test',
        ALLOWED_ORIGINS: 'chrome-extension://abc',
      };
      expect(parseEnv({ ...prod, BOOKS_PUBLIC_URL: 'http://books.test' }).problems.join()).toMatch(
        /BOOKS_PUBLIC_URL : https obligatoire/,
      );
      expect(parseEnv({ ...prod, BOOKS_PUBLIC_URL: 'http://books.test', ALLOW_INSECURE: 'true' }).problems).toEqual([]);
      expect(parseEnv({ ...prod, BOOKS_PUBLIC_URL: 'https://books.test' }).problems).toEqual([]);
      expect(parseEnv({ ...prod, BOOKS_PUBLIC_URL: 'https://slopesque.test' }).env).toBeNull();
    });
    it('reads the limits as whole positive numbers', () => {
      expect(books('http://127.0.0.1:1', { BOOKS_MAX_MB: '0' }).problems.join()).toMatch(/^BOOKS_MAX_MB/);
      expect(books('http://127.0.0.1:1', { BOOKS_TTL_DAYS: '14' }).env?.BOOKS_TTL_DAYS).toBe(14);
    });
  });
});
