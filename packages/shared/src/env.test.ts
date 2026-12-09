import { describe, expect, it } from 'vitest';
import { RELEASES_URL } from './constants.js';
import { parseEnv } from './env.js';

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
});
