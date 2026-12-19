// A published book shared out of the game (openspec: add-book-app, book-publish « Aperçu de lien par Open Graph »,
// « Lecture seule, par lien, jamais indexé », « Chemins du domaine des livres »), against the built server (dist/):
// `robots.txt` open to the link preview robots only, `noindex` on every answer all the same; the tags a preview reads
// on the served page (the tool's name, language, picture's type and words, colour, author and pages); the books' icon
// served (`/_/` by its fingerprint, `/favicon.ico`) and named by every page; the preview picture's address versioned,
// a book published again showing its new cover under a new one.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import sharp from 'sharp';
import type { BookManifest } from '@slopesque/book';
import type { BookOnline } from '@slopesque/shared';
import { publishing, sha256, smallBook, type SmallBook } from './support/books.js';
import { load } from './support/media.js';
import { dbUp, startServer, type Server } from './support/server.js';

let srv: Server;
const { publish, author } = publishing(() => srv);
let book: SmallBook, online: BookOnline, lea: Awaited<ReturnType<typeof author>>;
const at = (path: string, init?: RequestInit) => load(`${srv.BOOKS}${path}`, init);
const metaOf = (html: string, key: string) =>
  html.match(new RegExp(`<meta (?:name|property)="${key}" content="([^"]*)">`))?.[1];
const linkOf = (html: string, rel: string) => html.match(new RegExp(`<link rel="${rel}" href="([^"]+)">`))?.[1];
/** The colour at the middle of a preview picture (the cover, held whole on its background). */
async function middle(jpeg: Buffer) {
  const { data, info } = await sharp(jpeg).raw().toBuffer({ resolveWithObject: true });
  const i = ((info.height >> 1) * info.width + (info.width >> 1)) * info.channels;
  return [...data.subarray(i, i + 3)];
}
const near = (a: number[], b: number[]) => a.every((c, i) => Math.abs(c - b[i]!) <= 8);

describe.skipIf(!dbUp)('Ma Petite Histoire: a book shared out of the game', () => {
  beforeAll(async () => {
    srv = await startServer();
    book = await smallBook();
    book.manifest.title = 'La forêt "bleue" <b>';
    const p = book.manifest.presentation;
    book.manifest.presentation = { ...p, background: { kind: 'solid', color: '#23443a', intensity: 'normal' } };
    lea = await author();
    online = await publish(lea, `foret-${Math.random().toString(36).slice(2, 8)}`, book);
  });
  afterAll(() => srv?.stop());

  it('opens robots.txt to the link preview robots only, and still says noindex on every answer', async () => {
    const r = await at('/robots.txt');
    expect([r.status, r.headers.get('content-type')]).toEqual([200, 'text/plain; charset=utf-8']);
    const text = await r.text();
    for (const robot of [
      'Twitterbot',
      'facebookexternalhit',
      'LinkedInBot',
      'Discordbot',
      'TelegramBot',
      'Slackbot-LinkExpanding',
    ])
      expect(text, robot).toContain(`User-agent: ${robot}\nAllow: /\n`);
    expect(text.endsWith('\nUser-agent: *\nDisallow: /\n')).toBe(true);
    expect(text).not.toMatch(/googlebot|bingbot/i);
    for (const path of ['/robots.txt', `/${online.name}/`, `/${online.name}/og.jpg`, '/'])
      expect((await at(path)).headers.get('x-robots-tag'), path).toBe('noindex, nofollow');
  });

  it('writes the tags a link preview reads: the tool, the language, the picture, the colour, author and pages', async () => {
    const html = await (await at(`/${online.name}/`)).text();
    const manifest = (await (await at(`/${online.name}/manifest.json`)).json()) as BookManifest;
    expect(metaOf(html, 'og:site_name')).toBe('Ma Petite Histoire');
    expect(metaOf(html, 'og:locale')).toBe('fr_FR');
    expect(metaOf(html, 'og:image')).toBe(`${srv.BOOKS}/${online.name}/og.jpg?v=${manifest.build.hash.slice(0, 16)}`);
    expect(metaOf(html, 'og:image:type')).toBe('image/jpeg');
    const alt = 'Couverture de « La forêt &quot;bleue&quot; &lt;b&gt; »';
    expect([metaOf(html, 'og:image:alt'), metaOf(html, 'twitter:image:alt')]).toEqual([alt, alt]);
    expect(metaOf(html, 'theme-color')).toBe('#23443a');
    expect([metaOf(html, 'twitter:label1'), metaOf(html, 'twitter:data1')]).toEqual(['Auteur', book.manifest.author]);
    // the interior pages, as the app counts them: the four textures less the two covers
    expect(book.manifest.textures.pages).toHaveLength(4);
    expect([metaOf(html, 'twitter:label2'), metaOf(html, 'twitter:data2')]).toEqual(['Pages', '2']);
    expect(html).not.toMatch(/<b>|slopesque/i);
    const og = await at(`/${online.name}/og.jpg?v=${manifest.build.hash.slice(0, 16)}`);
    const jpeg = Buffer.from(await og.arrayBuffer());
    const meta = await sharp(jpeg).metadata();
    expect([og.status, og.headers.get('content-type'), meta.width, meta.height]).toEqual([
      200,
      'image/jpeg',
      1200,
      630,
    ]);
    expect(jpeg.length).toBeLessThanOrEqual(550_000);
  });

  it('serves the books’ icon by its fingerprint and at /favicon.ico, named by every page of the host', async () => {
    const pages = [`/${online.name}/`, '/', '/personne-ici/'];
    const html = await Promise.all(pages.map(async p => (await at(p)).text()));
    const svg = linkOf(html[0]!, 'icon')!,
      png = linkOf(html[0]!, 'apple-touch-icon')!;
    for (const [i, h] of html.entries())
      expect([linkOf(h, 'icon'), linkOf(h, 'apple-touch-icon')], pages[i]).toEqual([svg, png]);
    expect(svg).toMatch(/^\/_\/book-icon-[0-9a-f]{16}\.svg$/);
    const s = await at(svg);
    expect([s.status, s.headers.get('content-type'), s.headers.get('cache-control')]).toEqual([
      200,
      'image/svg+xml',
      'public, max-age=31536000, immutable',
    ]);
    expect(await s.text()).toMatch(/^<svg [^>]*viewBox="0 0 32 32">/);
    const p = await at(png);
    expect([p.status, p.headers.get('content-type'), p.headers.get('cache-control')]).toEqual([
      200,
      'image/png',
      'public, max-age=31536000, immutable',
    ]);
    const touch = Buffer.from(await p.arrayBuffer());
    const meta = await sharp(touch).metadata();
    expect([meta.format, meta.width, meta.height]).toEqual(['png', 180, 180]);
    const ico = await at('/favicon.ico');
    expect([ico.status, ico.headers.get('content-type'), ico.headers.get('cache-control')]).toEqual([
      200,
      'image/png',
      'public, max-age=86400',
    ]);
    expect(Buffer.from(await ico.arrayBuffer()).equals(touch)).toBe(true);
    // loaded by the page: an image of this origin, as the CSP allows
    expect(s.headers.get('content-security-policy')).toContain("img-src 'self'");
  });

  it('versions the preview picture: published again with a new cover, a new address and the new cover', async () => {
    const before = await (await at(`/${online.name}/`)).text();
    const first = metaOf(before, 'og:image')!;
    const old = Buffer.from(await (await at(`/${online.name}/og.jpg`)).arrayBuffer());
    const cover = await sharp({ create: { width: 64, height: 64, channels: 3, background: '#c03030' } })
      .webp()
      .toBuffer();
    book.files.set(sha256(cover), cover);
    book.manifest.textures.pages[0] = { ...book.manifest.textures.pages[0]!, full: sha256(cover) };
    await publish(lea, online.name, book, online.bookId);
    const after = await (await at(`/${online.name}/`)).text();
    const second = metaOf(after, 'og:image')!;
    expect(second).not.toBe(first);
    expect(second.replace(/\?v=.*/, '')).toBe(first.replace(/\?v=.*/, ''));
    // the route reads no query: the old address and the new one give the new cover
    for (const address of [second, first]) {
      const jpeg = Buffer.from(await (await load(address)).arrayBuffer());
      expect(near(await middle(jpeg), [0xc0, 0x30, 0x30]), address).toBe(true);
      expect(jpeg.equals(old)).toBe(false);
    }
  });
});
