import { describe, expect, it } from 'vitest';
import type { BookManifest } from '../schema/manifest.js';
import { manifest } from '../test-support.js';
import { BOOK_PAGE_IDS, bookPage, type BookPageInput } from './book-page.js';

const TRAP_TITLE = '</script><script>alert(1)</script>';
const TRAP_AUTHOR = '<img src=x onerror="alert(1)">';
const reader = { code: 'window.r = "</script><!--<script>"; /* </SCRIPT> */', css: 'a::after{content:"</style>"}' };

const inline = (m: BookManifest = manifest(), more: Partial<BookPageInput> = {}) =>
  bookPage({
    mode: 'inline',
    manifest: m,
    reader,
    icon: { href: 'data:image/png;base64,AAAA', touch: null },
    links: null,
    ...more,
  } as BookPageInput);
const files = (m: BookManifest = manifest()) =>
  bookPage({
    mode: 'files',
    manifest: m,
    reader: { script: '/_/reader-abc.js', style: '/_/reader-abc.css' },
    manifestUrl: 'manifest.json',
    icon: { href: '/_/book-icon-abc.svg', touch: '/_/book-icon-abc-180.png' },
    links: { url: 'http://books.test/pipo/', image: 'http://books.test/pipo/og.jpg?v=abc' },
  });
/** The text between the inline manifest's script tags. */
const inlineJson = (html: string) => {
  const open = `<script type="application/json" id="${BOOK_PAGE_IDS.manifest}">`;
  return html.slice(html.indexOf(open) + open.length, html.indexOf('</script>'));
};
const metaOf = (html: string, key: string) =>
  html.match(new RegExp(`<meta (?:name|property)="${key}" content="([^"]*)">`))?.[1];

describe('bookPage, inline (the single file)', () => {
  it('holds the manifest, the reader and its style sheet: nothing loaded from elsewhere', () => {
    const html = inline().join('');
    expect(JSON.parse(inlineJson(html))).toEqual(manifest());
    expect(html).not.toMatch(/<script[^>]* src=|type="module"|<link rel="stylesheet"/);
    expect(html).toContain('<link rel="icon" href="data:image/png;base64,AAAA">');
    expect(html).not.toContain('apple-touch-icon');
    expect(html.match(/^<script/gm)).toHaveLength(2);
    expect(html.match(/<\/script>/g)).toHaveLength(2); // the reader's own `</script>` cannot end its element
    expect(html).toContain('window.r = "<\\/script><\\x21--<script>"; /* <\\/SCRIPT> */');
    expect(html).toContain('<style>a::after{content:"<\\/style>"}</style>');
    expect(html).toContain(`<main id="${BOOK_PAGE_IDS.root}"`);
  });

  it('escapes a player’s text everywhere: title, Open Graph, author, the manifest', () => {
    const m = { ...manifest(), title: TRAP_TITLE, author: TRAP_AUTHOR };
    const html = inline(m).join('');
    expect(html).toContain('<title>&lt;/script&gt;&lt;script&gt;alert(1)&lt;/script&gt;</title>');
    expect(metaOf(html, 'og:title')).toBe('&lt;/script&gt;&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(metaOf(html, 'book:author')).toBe('&lt;img src=x onerror=&quot;alert(1)&quot;&gt;');
    expect(html).not.toContain('<img');
    expect(html.match(/<\/script>/g)).toHaveLength(2);
    expect(JSON.parse(inlineJson(html))).toMatchObject({ title: TRAP_TITLE, author: TRAP_AUTHOR });
  });

  it('keeps each long data: address in a part of its own, the whole still the same JSON', () => {
    const big = `data:image/webp;base64,${'A'.repeat(200_000)}`;
    const m = manifest();
    m.textures.pages = [0, 1, 2].map(() => ({ full: big, low: big, w: 2048, h: 2048 }));
    const parts = inline(m);
    expect(parts.filter(p => p === `"${big}"`)).toHaveLength(6);
    expect(Math.max(...parts.filter(p => p !== `"${big}"`).map(p => p.length))).toBeLessThan(10_000);
    expect(JSON.parse(inlineJson(parts.join('')))).toEqual(m);
  });

  it('is the same page for the same book', () => {
    expect(inline()).toEqual(inline());
  });
});

describe('bookPage, files (an archive, the server)', () => {
  it('names the reader and the manifest by address: no inline script nor style (a strict CSP)', () => {
    const html = files().join('');
    expect(html).toContain('<link rel="stylesheet" href="/_/reader-abc.css">');
    expect(html).toContain('<script src="/_/reader-abc.js" defer></script>');
    expect(metaOf(html, BOOK_PAGE_IDS.manifest)).toBe('manifest.json');
    expect(html).not.toMatch(/<style|<script>|<script type=|data:/);
    expect(html).toContain('<link rel="icon" href="/_/book-icon-abc.svg">');
    expect(html).toContain('<link rel="apple-touch-icon" href="/_/book-icon-abc-180.png">');
  });

  it('writes the head: language, description, Open Graph with absolute addresses', () => {
    const html = files().join('');
    expect(html).toMatch(/^<!doctype html>\n<html lang="fr">/);
    expect(metaOf(html, 'og:type')).toBe('book');
    expect(metaOf(html, 'og:url')).toBe('http://books.test/pipo/');
    expect(metaOf(html, 'og:image')).toBe('http://books.test/pipo/og.jpg?v=abc');
    expect(metaOf(html, 'description')).toBe('Un livre de Léa Martin, à feuilleter page à page.');
    expect(metaOf(html, 'og:description')).toBe(metaOf(html, 'description'));
    const en = files({ ...manifest(), lang: 'en' }).join('');
    expect(en).toContain('<html lang="en">');
    expect(metaOf(en, 'description')).toBe('A book by Léa Martin, to leaf through page by page.');
    expect(en).toContain('<noscript>This book needs JavaScript to open.</noscript>');
  });

  it("says the author's own description of the link, escaped, when there is one", () => {
    const m = manifest();
    const html = files({ ...m, presentation: { ...m.presentation, description: ' Un nuage <b>curieux</b> ' } }).join(
      '',
    );
    expect(metaOf(html, 'description')).toBe('Un nuage &lt;b&gt;curieux&lt;/b&gt;');
    expect(html).not.toContain('<b>');
    expect(metaOf(html, 'og:description')).toBe(metaOf(html, 'description'));
  });

  it('has no link preview tags without the published addresses', () => {
    const html = bookPage({
      mode: 'files',
      manifest: manifest(),
      reader: { script: 'reader.js', style: 'reader.css' },
      manifestUrl: 'manifest.json',
      icon: null,
      links: null,
    }).join('');
    expect(html).not.toMatch(/og:url|og:image|twitter:card|twitter:image|rel="icon"|apple-touch-icon/);
  });
});
