// The books host (T-187, F-164b, T-196): the same Nest server on the same port, chosen by `Host` before anything else
// — on that host only these paths answer (the API, the pictures, the WebSocket: 404), and on the API's host none of
// them does. `/` the home book (home-book.ts; a few words without it), `robots.txt` and `favicon.ico` (the books'
// icon); `/_/` the server's reader, the site's style sheet and icon (immutable) and the home book's files
// (`/_/home/…`); `/<name>` → 301 `/<name>/`; `/<name>/` the page assembled around the server's reader,
// `/<name>/manifest.json` (both `no-cache`, 120 a minute per IP); `/<name>/f/<sha256>.webp|mp3` (immutable a year);
// `/<name>/og.jpg` (a day, for link previews; the page names it with `?v=` and its version's build hash, so that a
// preview kept by address follows a book published again — the query is not read); `/<name>/cover.webp` (the cover's
// thumbnail the book's card in Slopesque's chat shows, versioned the same way by the card the server writes).
// A name unknown or ended — even before the hourly sweep — is « Ce livre n'est plus en ligne » (404); a storage that
// does not answer, 503, the rest of the server going on.
import { Inject, Injectable } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { bookPage, type BookManifest } from '@slopesque/book';
import { LIMITS } from '@slopesque/shared';
import { CacheService } from '../cache/cache.service.js';
import { ENV, type Env } from '../config/config.module.js';
import { clientIp } from '../realtime/client-ip.js';
import { booksHeaders, CACHE } from './book-headers.js';
import { BOOK_FILE_TYPES, BookFiles, bookKey, BooksStorageDown } from './book-files.js';
import { BookReader, type ReaderBuild } from './book-reader.js';
import { BOOK_ICON, bookIconPng, PAGE_ICON } from './book-icon.js';
import { ROBOTS, SITE_CSS, sitePages } from './book-site.js';
import { HOME_PATH, HomeBook } from './home-book.js';
import { BookStore, type BookRow } from './book-store.js';
import { versioned } from './book-view.js';
import { BooksConfig } from './books-config.js';

const NAME = '[a-z0-9]+(?:-[a-z0-9]+)*';
const ROUTE = new RegExp(`^/(${NAME})(/(?:manifest\\.json|og\\.jpg|cover\\.webp|f/([0-9a-f]{64})\\.(webp|mp3))?)?$`);
const HTML = 'text/html; charset=utf-8';
/** The pictures of a version read from other origins (link previews, the chat's card), by their path. */
const PICTURES = { '/og.jpg': 'og', '/cover.webp': 'cover' } as const;
/** The manifests read lately (a book's page and manifest are read at each visit), by book and build. */
const MANIFESTS_KEPT = 64;

@Injectable()
export class BooksHost {
  private readonly pages: ReturnType<typeof sitePages>;
  private readonly https: boolean;
  private readonly manifests = new Map<string, { json: Buffer; manifest: BookManifest }>();

  constructor(
    @Inject(ENV) private readonly env: Env,
    private readonly config: BooksConfig,
    private readonly reader: BookReader,
    private readonly store: BookStore,
    private readonly files: BookFiles,
    private readonly cache: CacheService,
    private readonly homeBook: HomeBook,
  ) {
    this.pages = sitePages(config.lifetimeDays);
    this.https = config.origin?.startsWith('https:') ?? false;
  }

  /** The Express handler, first of all: a request for another host goes on. */
  readonly handle = (req: Request, res: Response, next: NextFunction) => {
    if (!this.config.isBooksHost(req.headers.host)) return next();
    booksHeaders(res, this.https);
    // read only: no route takes anything (Caddy answers 405 before; here, nothing is found)
    if (req.method !== 'GET' && req.method !== 'HEAD') return this.gone(req, res);
    this.route(req, res).catch(e => {
      if (e instanceof BooksStorageDown) this.send(req, res, 503, HTML, this.pages.down, CACHE.none);
      else next(e);
    });
  };

  private async route(req: Request, res: Response) {
    const path = req.path;
    if (path === '/') return this.home(req, res);
    if (path === '/robots.txt')
      return this.send(req, res, 200, 'text/plain; charset=utf-8', Buffer.from(ROBOTS), CACHE.day);
    if (path === '/favicon.ico') return this.send(req, res, 200, BOOK_ICON.png.type, await bookIconPng(), CACHE.day);
    if (path.startsWith(`/${HOME_PATH}`)) return this.homeFile(req, res, path.slice(HOME_PATH.length + 1));
    if (path.startsWith('/_/')) return this.asset(req, res, path.slice(3));
    const m = ROUTE.exec(path);
    if (!m) return this.gone(req, res);
    const [, name = '', rest, sha, ext] = m;
    if (rest === undefined) {
      const query = req.originalUrl.indexOf('?');
      res.setHeader('Location', `/${name}/${query < 0 ? '' : req.originalUrl.slice(query)}`);
      return this.send(req, res, 301, 'text/plain; charset=utf-8', Buffer.alloc(0), CACHE.hour);
    }
    const viewed = rest === '/' || rest === '/manifest.json';
    if (viewed && !(await this.allowView(req))) {
      res.setHeader('Retry-After', '60');
      return this.send(
        req,
        res,
        429,
        'text/plain; charset=utf-8',
        Buffer.from('Doucement : réessaie dans une minute.\n'),
        CACHE.none,
      );
    }
    const book = await this.store.online(name);
    if (!book) return this.gone(req, res);
    if (sha && ext) return this.file(req, res, book, ext === 'webp' ? 'texture' : 'audio', sha);
    if (rest === '/og.jpg' || rest === '/cover.webp') {
      const kind = PICTURES[rest];
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      return this.stream(req, res, bookKey(book.id, kind, book.buildHash), BOOK_FILE_TYPES[kind].type, CACHE.day);
    }
    if (!this.reader.build) return this.send(req, res, 503, HTML, this.pages.down, CACHE.none);
    if (this.fresh(req, res, `${book.buildHash}-${this.reader.build.hash}`)) return;
    const { json, manifest } = await this.manifest(book);
    if (rest === '/manifest.json') return this.send(req, res, 200, BOOK_FILE_TYPES.manifest.type, json, CACHE.none);
    const url = this.config.url(book.name);
    const links = { url, image: versioned(`${url}og.jpg`, book.buildHash) };
    return this.page(req, res, this.reader.build, manifest, links, 'manifest.json');
  }

  /** `/`: the home book in the server's reader, or a few words without it. */
  private async home(req: Request, res: Response) {
    const home = await this.homeBook.get();
    const build = this.reader.build;
    if (!home || !build) return this.send(req, res, 200, HTML, this.pages.home, CACHE.hour);
    if (this.fresh(req, res, `home-${home.manifest.build.hash}`)) return;
    const url = this.config.homeUrl;
    const links = { url, image: versioned(`${url}${HOME_PATH}og.jpg`, home.manifest.build.hash) };
    return this.page(req, res, build, home.manifest, links, `${HOME_PATH}manifest.json`);
  }

  /** A book's page assembled around the server's reader. */
  private page(
    req: Request,
    res: Response,
    build: ReaderBuild,
    manifest: BookManifest,
    links: { url: string; image: string },
    manifestUrl: string,
  ) {
    const reader = { script: `/_/${build.script}`, style: `/_/${build.style}` };
    const html = bookPage({ mode: 'files', manifest, icon: PAGE_ICON, links, reader, manifestUrl });
    return this.send(req, res, 200, HTML, Buffer.from(html.join('')), CACHE.none);
  }

  /** The home book's manifest, files and preview picture. */
  private async homeFile(req: Request, res: Response, name: string) {
    const home = await this.homeBook.get();
    if (!home) return this.gone(req, res);
    if (name === 'manifest.json') return this.send(req, res, 200, BOOK_FILE_TYPES.manifest.type, home.json, CACHE.none);
    if (name === 'og.jpg') {
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      return this.send(req, res, 200, BOOK_FILE_TYPES.og.type, await this.homeBook.ogImage(home), CACHE.day);
    }
    const f = home.files.get(name);
    if (!f) return this.gone(req, res);
    return this.send(req, res, 200, f.type, f.body, CACHE.immutable);
  }

  private allowView(req: Request) {
    const ip = clientIp(req.headers, req.socket.remoteAddress ?? '', this.env.TRUST_PROXY);
    return this.cache.allow(`bookViews:${ip}`, LIMITS.bookViews.count, LIMITS.bookViews.perMs);
  }

  /** The page and the manifest change with the build and the server's reader only: a revalidation. */
  private fresh(req: Request, res: Response, version: string) {
    const tag = `"${version}"`;
    res.setHeader('ETag', tag);
    if (req.headers['if-none-match'] !== tag) return false;
    res.status(304).end();
    return true;
  }

  private async manifest(book: BookRow) {
    const key = `${book.id}:${book.buildHash}`;
    const kept = this.manifests.get(key);
    if (kept) return kept;
    const json = await this.files.readBuffer(bookKey(book.id, 'manifest', book.buildHash));
    if (!json) throw new BooksStorageDown(`manifeste absent (${book.name})`);
    const read = { json, manifest: JSON.parse(json.toString('utf8')) as BookManifest };
    this.manifests.set(key, read);
    if (this.manifests.size > MANIFESTS_KEPT) this.manifests.delete(this.manifests.keys().next().value!);
    return read;
  }

  private async asset(req: Request, res: Response, name: string) {
    if (name === SITE_CSS.name)
      return this.send(req, res, 200, 'text/css; charset=utf-8', SITE_CSS.body, CACHE.immutable);
    if (name === BOOK_ICON.svg.name)
      return this.send(req, res, 200, BOOK_ICON.svg.type, BOOK_ICON.svg.body, CACHE.immutable);
    if (name === BOOK_ICON.png.name)
      return this.send(req, res, 200, BOOK_ICON.png.type, await bookIconPng(), CACHE.immutable);
    const f = this.reader.build?.files.get(name);
    if (!f) return this.gone(req, res);
    return this.send(req, res, 200, f.type, f.body, CACHE.immutable);
  }

  private async file(req: Request, res: Response, book: BookRow, kind: 'texture' | 'audio', sha: string) {
    if (!(await this.store.hasFile(book.id, kind, sha))) return this.gone(req, res);
    return this.stream(req, res, bookKey(book.id, kind, sha), BOOK_FILE_TYPES[kind].type, CACHE.immutable);
  }

  private async stream(req: Request, res: Response, key: string, type: string, cache: string) {
    const o = await this.files.read(key);
    if (!o) return this.gone(req, res);
    res.status(200).setHeader('Content-Type', type);
    res.setHeader('Cache-Control', cache);
    if (o.bytes !== null) res.setHeader('Content-Length', String(o.bytes));
    if (req.method === 'HEAD') {
      (o.body as NodeJS.ReadableStream & { destroy?: () => void }).destroy?.();
      return void res.end();
    }
    o.body.on('error', () => res.destroy());
    o.body.pipe(res);
  }

  private gone(req: Request, res: Response) {
    return this.send(req, res, 404, HTML, this.pages.gone, CACHE.none);
  }

  private send(req: Request, res: Response, status: number, type: string, body: Buffer, cache: string) {
    res.status(status).setHeader('Content-Type', type);
    res.setHeader('Cache-Control', cache);
    res.setHeader('Content-Length', String(body.length));
    res.end(req.method === 'HEAD' ? undefined : body);
  }
}
