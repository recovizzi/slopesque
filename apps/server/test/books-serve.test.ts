// The books host (openspec: add-book-app, book-publish, T-187, T-191, T-199), against the built server (dist/): the
// same server and port, chosen by `Host` (here 127.0.0.1, the API on localhost). The page assembled around the
// server's reader with its Open Graph tags, the manifest the server wrote, the files by fingerprint, the preview
// picture (1200 × 630 JPEG), the reader's files, `/` the home book (the API host's own `/` unchanged) and
// `robots.txt`, a book no longer online, the strict headers, no name of the game anywhere on that host, no cookie
// anywhere, the API and the socket absent from that host, the books absent from the API's, and the views counted per
// IP. The storage down: books-retention.test.ts.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import sharp from 'sharp';
import { io } from 'socket.io-client';
import type { BookManifest } from '@slopesque/book';
import type { BookOnline } from '@slopesque/shared';
import { publishing, smallBook, type SmallBook } from './support/books.js';
import { load } from './support/media.js';
import { dbUp, fakeIp, startServer, type Server } from './support/server.js';

let srv: Server;
const { publish, author } = publishing(() => srv);
const CSP =
  "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; " +
  "connect-src 'self'; font-src 'self'; worker-src 'self' blob:; base-uri 'none'; form-action 'none'; " +
  "frame-ancestors 'none'";
let book: SmallBook, online: BookOnline;
const at = (path: string, init?: RequestInit) => load(`${srv.BOOKS}${path}`, init);

describe.skipIf(!dbUp)('Ma Petite Histoire: the books host', () => {
  beforeAll(async () => {
    srv = await startServer({ env: { TRUST_PROXY: 'true' } });
    book = await smallBook({ sound: true });
    book.manifest.title = 'Pipo </title><script>alert(1)</script> & co';
    online = await publish(await author(), `pipo-${Math.random().toString(36).slice(2, 8)}`, book);
  });
  afterAll(() => srv?.stop());

  it("serves the book's page: the server's reader, its manifest by address, Open Graph, the player's text escaped", async () => {
    const r = await at(`/${online.name}/`);
    expect(r.status).toBe(200);
    expect(r.headers.get('content-type')).toBe('text/html; charset=utf-8');
    expect(r.headers.get('cache-control')).toBe('no-cache');
    const html = await r.text();
    expect(html).toContain('<title>Pipo &lt;/title&gt;&lt;script&gt;alert(1)&lt;/script&gt; &amp; co</title>');
    expect(html).not.toContain('<script>alert');
    expect(html).toContain('<script src="/_/reader-test0001.js" defer></script>');
    expect(html).toContain('<link rel="stylesheet" href="/_/reader-test0001.css">');
    expect(html).toContain('<meta name="mph-manifest" content="manifest.json">');
    expect(html).toContain(`<meta property="og:url" content="${srv.BOOKS}/${online.name}/">`);
    expect(html).toMatch(
      new RegExp(`<meta property="og:image" content="${srv.BOOKS}/${online.name}/og\\.jpg\\?v=[0-9a-f]{16}">`),
    );
    expect(html).toContain('<meta property="og:image:width" content="1200">');
    expect(html).toContain('<meta property="og:type" content="book">');
    expect(html).toContain(`Un livre de ${book.manifest.author}`);
    // the book's author, never the account: neither its name nor the book's internal id
    expect(html).not.toContain('Léa');
    expect(html).not.toContain(online.bookId);
    expect(html).not.toMatch(/<script>|<style>/); // nothing inline
    // a revalidation
    const again = await at(`/${online.name}/`, { headers: { 'if-none-match': r.headers.get('etag')! } });
    expect(again.status).toBe(304);
  });

  it('redirects a name without its final slash, the query kept', async () => {
    const r = await at(`/${online.name}?x=1`, { redirect: 'manual' });
    expect([r.status, r.headers.get('location')]).toEqual([301, `/${online.name}/?x=1`]);
  });

  it('serves the manifest the server wrote: the files at their addresses, its build hash', async () => {
    const r = await at(`/${online.name}/manifest.json`);
    expect(r.headers.get('content-type')).toBe('application/json; charset=utf-8');
    expect(r.headers.get('cache-control')).toBe('no-cache');
    const m = (await r.json()) as BookManifest;
    const cover = book.manifest.textures.pages[0]!;
    expect(m.textures.pages[0]).toEqual({ ...cover, full: `f/${cover.full}.webp`, low: `f/${cover.low}.webp` });
    expect(m.sound!.sounds[0]!.src).toBe(`f/${book.manifest.sound!.sounds[0]!.src}.mp3`);
    expect(m.build.hash).toBe(online.buildHash);
    expect(m.title).toBe(book.manifest.title);
    expect(JSON.stringify(m)).not.toContain(online.bookId);
  });

  it('serves the textures and the sounds by fingerprint, with their own type, immutable', async () => {
    const sha = book.manifest.textures.pages[2]!.full;
    const r = await at(`/${online.name}/f/${sha}.webp`);
    expect([r.status, r.headers.get('content-type'), r.headers.get('cache-control')]).toEqual([
      200,
      'image/webp',
      'public, max-age=31536000, immutable',
    ]);
    expect(Buffer.from(await r.arrayBuffer()).equals(book.files.get(sha)!)).toBe(true);
    const head = await at(`/${online.name}/f/${sha}.webp`, { method: 'HEAD' });
    expect([head.status, head.headers.get('content-length')]).toEqual([200, String(book.files.get(sha)!.length)]);
    const sound = book.manifest.sound!.sounds[0]!.src;
    expect((await at(`/${online.name}/f/${sound}.mp3`)).headers.get('content-type')).toBe('audio/mpeg');
    // a fingerprint of no file of this book, a texture asked as a sound
    expect((await at(`/${online.name}/f/${'0'.repeat(64)}.webp`)).status).toBe(404);
    expect((await at(`/${online.name}/f/${sha}.mp3`)).status).toBe(404);
  });

  it('makes the preview picture from the cover: a 1200 × 630 JPEG, readable from any origin, a day', async () => {
    const r = await at(`/${online.name}/og.jpg`);
    expect([r.status, r.headers.get('content-type'), r.headers.get('cache-control')]).toEqual([
      200,
      'image/jpeg',
      'public, max-age=86400',
    ]);
    expect(r.headers.get('cross-origin-resource-policy')).toBe('cross-origin');
    const meta = await sharp(Buffer.from(await r.arrayBuffer())).metadata();
    expect([meta.format, meta.width, meta.height]).toEqual(['jpeg', 1200, 630]);
  });

  it("serves the server's reader under /_/, immutable", async () => {
    const js = await at('/_/reader-test0001.js');
    expect([js.status, js.headers.get('content-type'), js.headers.get('cache-control')]).toEqual([
      200,
      'text/javascript; charset=utf-8',
      'public, max-age=31536000, immutable',
    ]);
    expect(await js.text()).toContain('dataset.reader');
    expect((await at('/_/reader-test0001.css')).headers.get('content-type')).toBe('text/css; charset=utf-8');
    expect((await at('/_/ui-test.woff2')).headers.get('content-type')).toBe('font/woff2');
    expect((await at('/_/reader-autre.js')).status).toBe(404);
  });

  it('serves the home book at /: the server’s reader around its manifest, its own preview, nothing listed', async () => {
    const r = await at('/');
    expect([r.status, r.headers.get('cache-control')]).toEqual([200, 'no-cache']);
    const html = await r.text();
    expect(html).toContain('<title>Ma Petite Histoire</title>');
    expect(html).toContain('<script src="/_/reader-test0001.js" defer></script>');
    expect(html).toContain('<meta name="mph-manifest" content="_/home/manifest.json">');
    expect(html).toContain(`<meta property="og:url" content="${srv.BOOKS}/">`);
    expect(html).toMatch(
      new RegExp(`<meta property="og:image" content="${srv.BOOKS}/_/home/og\\.jpg\\?v=[0-9a-f]{16}">`),
    );
    expect(html).not.toContain(online.name);
    expect(html).not.toMatch(/<script>|<style>/);
    expect((await at('/', { headers: { 'if-none-match': r.headers.get('etag')! } })).status).toBe(304);
    const manifest = (await (await at('/_/home/manifest.json')).json()) as BookManifest;
    expect(manifest.title).toBe('Ma Petite Histoire');
    const cover = manifest.textures.pages[0]!.full;
    expect(cover).toMatch(/^_\/home\/[0-9a-f]{64}\.webp$/);
    const texture = await at(`/${cover}`);
    expect([texture.status, texture.headers.get('content-type'), texture.headers.get('cache-control')]).toEqual([
      200,
      'image/webp',
      'public, max-age=31536000, immutable',
    ]);
    const og = await at('/_/home/og.jpg');
    expect([og.headers.get('content-type'), og.headers.get('cross-origin-resource-policy')]).toEqual([
      'image/jpeg',
      'cross-origin',
    ]);
    const meta = await sharp(Buffer.from(await og.arrayBuffer())).metadata();
    expect([meta.format, meta.width, meta.height]).toEqual(['jpeg', 1200, 630]);
    expect((await at(`/_/home/${'0'.repeat(64)}.webp`)).status).toBe(404);
  });

  it('keeps / of the API host as it was, and the home book off it', async () => {
    const home = await (await load(`${srv.URL}/`)).text();
    expect(home).toContain("Ce jeu se joue depuis l'extension de navigateur.");
    expect(home).not.toContain('mph-manifest');
    expect((await load(`${srv.URL}/_/home/manifest.json`)).status).toBe(404);
  });

  it('never names the game around it: the home book, a book, a book gone, the reader, the icon, the headers', async () => {
    const page = await (await at(`/${online.name}/`)).text();
    const icon = (rel: string) => page.match(new RegExp(`<link rel="${rel}" href="([^"]+)">`))![1]!;
    const texts = [
      '/',
      '/_/home/manifest.json',
      `/${online.name}/`,
      `/${online.name}/manifest.json`,
      '/nope/',
      '/x.ico',
      '/robots.txt',
      '/_/reader-test0001.js',
      '/_/reader-test0001.css',
      icon('icon'),
    ];
    const pictures = ['/_/home/og.jpg', `/${online.name}/og.jpg`, '/favicon.ico', icon('apple-touch-icon')];
    for (const path of [...texts, ...pictures]) {
      const r = await at(path);
      const headers = [...r.headers.entries()].map(([k, v]) => `${k}: ${v}`).join('\n');
      const body = texts.includes(path) ? await r.text() : '';
      expect(`${headers}\n${body}`, path).not.toMatch(/slopesque/i);
    }
  });

  it('answers « Ce livre n’est plus en ligne » for a name unknown, or a book ended even before the sweep', async () => {
    const gone = await at('/personne-ici/');
    expect(gone.status).toBe(404);
    const text = await gone.text();
    expect(text).toContain("Ce livre n'est plus en ligne.");
    expect(text).toContain('Les livres publiés restent 30 jours.');
    const other = await publish(
      await author('Max'),
      `fini-${Math.random().toString(36).slice(2, 8)}`,
      await smallBook(),
    );
    await srv.db`update books set expires_at = now() - interval '1 minute' where id = ${other.bookId}`;
    for (const path of ['/', '/manifest.json', '/og.jpg']) expect((await at(`/${other.name}${path}`)).status).toBe(404);
  });

  it('puts the strict headers on every answer of the books host, HSTS aside in http', async () => {
    const home = ['/', '/_/home/manifest.json', '/_/home/og.jpg'];
    for (const path of [
      `/${online.name}/`,
      `/${online.name}/manifest.json`,
      ...home,
      '/robots.txt',
      '/favicon.ico',
      '/nope/',
      '/_/x',
    ]) {
      const h = (await at(path)).headers;
      expect(h.get('content-security-policy')).toBe(CSP);
      expect(h.get('x-content-type-options')).toBe('nosniff');
      expect(h.get('referrer-policy')).toBe('no-referrer');
      expect(h.get('cross-origin-opener-policy')).toBe('same-origin');
      expect(h.get('cross-origin-resource-policy')).toBe(path.endsWith('og.jpg') ? 'cross-origin' : 'same-origin');
      expect(h.get('permissions-policy')).toContain('camera=()');
      expect(h.get('x-robots-tag')).toBe('noindex, nofollow');
      expect(h.get('x-powered-by')).toBeNull();
      expect(h.get('strict-transport-security')).toBeNull();
      expect(h.get('access-control-allow-origin')).toBeNull();
    }
    // read only, no report route: nothing but GET and HEAD is found
    for (const [method, path] of [
      ['POST', `/${online.name}/`],
      ['POST', '/_/report/x'],
      ['PUT', `/${online.name}/manifest.json`],
    ])
      expect((await at(path!, { method, body: 'x' })).status, `${method} ${path}`).toBe(404);
  });

  it('never sets a cookie, on the books host nor on the API', async () => {
    const paths = [
      `${srv.BOOKS}/`,
      `${srv.BOOKS}/_/home/manifest.json`,
      `${srv.BOOKS}/${online.name}/`,
      `${srv.BOOKS}/${online.name}/manifest.json`,
      `${srv.BOOKS}/${online.name}/og.jpg`,
      `${srv.BOOKS}/${online.name}/f/${book.manifest.textures.spine!.full}.webp`,
      `${srv.BOOKS}/_/reader-test0001.js`,
      `${srv.BOOKS}/nope/`,
      `${srv.URL}/`,
      `${srv.URL}/api/health`,
      `${srv.URL}/api/books/upload/commit`,
      `${srv.URL}/nope`,
    ];
    for (const url of paths) {
      const r = await load(url, url.endsWith('/commit') ? { method: 'POST' } : {});
      expect(r.headers.get('set-cookie'), url).toBeNull();
    }
  });

  it('keeps the API, the pictures and the socket off the books host, and the books off the API host', async () => {
    for (const path of ['/api/health', '/media/1', '/embed/youtube/abc', '/socket.io/?EIO=4&transport=polling'])
      expect((await at(path)).status, path).toBe(404);
    const s = io(srv.BOOKS, { transports: ['websocket'], reconnection: false, timeout: 3000 });
    const refused = await new Promise<boolean>(res => {
      s.once('connect', () => res(false));
      s.once('connect_error', () => res(true));
    });
    s.close();
    expect(refused).toBe(true);
    expect((await load(`${srv.URL}/${online.name}/`)).status).toBe(404);
    expect((await load(`${srv.URL}/_/reader-test0001.js`)).status).toBe(404);
  });

  it("counts the page's and the manifest's views per IP, 120 a minute; the files are not counted", async () => {
    const ip = fakeIp();
    const view = (path: string) => at(path, { headers: { 'x-forwarded-for': ip } });
    for (let i = 0; i < 120; i++) await view(i % 2 ? `/${online.name}/` : `/${online.name}/manifest.json`);
    const over = await view(`/${online.name}/`);
    expect(over.status).toBe(429);
    expect((await view(`/${online.name}/og.jpg`)).status).toBe(200);
    expect((await at(`/${online.name}/`, { headers: { 'x-forwarded-for': fakeIp() } })).status).toBe(200);
  });
});
