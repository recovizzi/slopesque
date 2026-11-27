import { expect, it } from 'vitest';
import { devPublicUrlWarning, isInsecureUrl, isLocalUrl } from './url.js';

it('says which addresses travel in clear outside this machine or the local network', () => {
  expect(isInsecureUrl('http://localhost:23100')).toBe(false);
  expect(isInsecureUrl('http://192.168.1.20:23100')).toBe(false);
  expect(isInsecureUrl('https://1-2-3-4.sslip.io')).toBe(false);
  expect(isInsecureUrl('http://203.0.113.5:8080')).toBe(true);
});

it('says which addresses point at this machine', () => {
  expect(isLocalUrl('http://localhost:23100')).toBe(true);
  expect(isLocalUrl('http://127.0.0.1:23100')).toBe(true);
  expect(isLocalUrl('http://[::1]:23100')).toBe(true);
  expect(isLocalUrl('http://192.168.1.20:23100')).toBe(false);
  expect(isLocalUrl('https://example.org')).toBe(false);
  expect(isLocalUrl('pas une adresse')).toBe(false);
});

it('warns, in development only, when PUBLIC_URL is not local, without printing its host', () => {
  const w = devPublicUrlWarning('development', 'https://jeu.example.org');
  expect(w).toContain('adresse publique');
  expect(w).not.toContain('example.org');
  expect(devPublicUrlWarning(undefined, 'https://jeu.example.org')).not.toBeNull();
  expect(devPublicUrlWarning('development', 'http://localhost:23100')).toBeNull();
  expect(devPublicUrlWarning('production', 'https://jeu.example.org')).toBeNull();
});
