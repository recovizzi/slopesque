// @vitest-environment happy-dom
// The page gives « Partager » what it shares (main.ts → controls): the published page, which names its own address
// (`og:url`), has the button; the single file and the archive, which do not, never have it.
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { word } from '../i18n.js';
import { openReader } from './test-support.js';

vi.mock('../support.js', () => ({ webgl2Available: () => false }));

function meta(property: string, content: string) {
  const m = document.createElement('meta');
  m.setAttribute('property', property);
  m.setAttribute('content', content);
  document.head.append(m);
}

beforeEach(() => vi.resetModules());
afterEach(() => document.head.replaceChildren());

const shareButton = (host: HTMLElement) => host.querySelector(`button[aria-label="${word('fr', 'share')}"]`);

test('the published page has « Partager », its menu sharing the page’s address', async () => {
  meta('og:url', 'https://books.example/pipo/');
  meta('og:title', 'Pipo');
  const host = await openReader(6, '');
  await vi.waitFor(() => expect(shareButton(host)).not.toBeNull());
  expect(host.querySelector<HTMLInputElement>('.mph-share-address')?.value).toBe('https://books.example/pipo/');
});

test('the single file has no « Partager »', async () => {
  const host = await openReader(6, '');
  await vi.waitFor(() => expect(host.querySelector('.mph-controls')).not.toBeNull());
  expect(shareButton(host)).toBeNull();
  expect(host.querySelector('dialog')).toBeNull();
});
