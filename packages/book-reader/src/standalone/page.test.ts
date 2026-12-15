// @vitest-environment happy-dom
// The page's contract (T-170): the reader opens the book in the element `bookPage` writes for it and reads the manifest
// where `bookPage` puts it — inline in the single file, by the meta's address on the server — with the same ids
// (`BOOK_PAGE_IDS`) on both sides.
import { bookPage } from '@slopesque/book';
import { fixtureManifest } from '@slopesque/book/fixtures';
import { afterEach, describe, expect, test } from 'vitest';
import { manifestSource, readerHost } from './page.js';

const tex = { full: 'p.webp', low: 'p-lo.webp', w: 64, h: 64 };
const manifest = fixtureManifest({ pages: [tex, tex, tex, tex], spine: tex, endpapers: [] });

/** The page's head and body, written in the test's document (the reader's own files left out: nothing to load). */
function load(parts: string[]) {
  const html = parts.join('').replace(/<link [^>]*>|<script src=[^>]*><\/script>/g, '');
  const head = /<head>([\s\S]*)<\/head>/.exec(html)?.[1] ?? '';
  const body = /<body>([\s\S]*)<\/body>/.exec(html)?.[1] ?? '';
  document.head.innerHTML = head;
  document.body.innerHTML = body;
}

afterEach(() => {
  document.head.innerHTML = '';
  document.body.innerHTML = '';
});

describe('the page bookPage writes', () => {
  test('the single file: the book opens in its element, the manifest is the inline one', () => {
    load(bookPage({ mode: 'inline', manifest, reader: { code: '', css: '' }, icon: null, links: null }));
    expect(readerHost(document).tagName).toBe('MAIN');
    expect(readerHost(document)).not.toBe(document.body);
    const from = manifestSource(document);
    expect('inline' in from && JSON.parse(from.inline)).toMatchObject({ title: manifest.title, sheets: 1 });
  });

  test('the server’s page: the manifest at the meta’s address', () => {
    load(
      bookPage({
        mode: 'files',
        manifest,
        reader: { script: '/_/r.js', style: '/_/r.css' },
        manifestUrl: 'data/manifest-abc.json',
        icon: null,
        links: null,
      }),
    );
    expect(readerHost(document).tagName).toBe('MAIN');
    const from = manifestSource(document);
    expect('url' in from && from.url.pathname.endsWith('/data/manifest-abc.json')).toBe(true);
  });

  test('a page without them: the body, and manifest.json beside the page', () => {
    expect(readerHost(document)).toBe(document.body);
    const from = manifestSource(document);
    expect('url' in from && from.url.pathname.endsWith('/manifest.json')).toBe(true);
  });
});
