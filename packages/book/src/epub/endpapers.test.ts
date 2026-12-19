// The endpapers in the EPUB (spec « EPUB à mise en page fixe », « Les gardes dans l'EPUB »): its spine follows the open
// book's spreads for each binding — the cover alone on the right, the front endpaper on the left facing page 1, …, the
// last page on the left facing the back endpaper, the back cover alone on the left —, n + 4 pages whose sides
// alternate; an endpaper a picture (JPEG, declared once, shared by both) and no words, sound or button.
import { describe, expect, it } from 'vitest';
import { endpaperFaceMm } from '../cover/endpapers.js';
import { fixtureBook, perfectBook, stapledBook } from '../fixtures.js';
import type { Book } from '../schema/book.js';
import { EPUB_PATHS } from './files.js';
import { epubModel, type EpubModel } from './model.js';
import { epubPackageOpf } from './opf.js';
import { epubNavXhtml, epubPageXhtml } from './xhtml.js';

const NOW = new Date('2026-12-19T09:00:00Z');

const BOOKS: [string, Book][] = [
  ['hardcover', fixtureBook('portrait').book],
  ['stapled', stapledBook().book],
  ['perfectBound', perfectBook(40).book],
];

const model = (book: Book): EpubModel =>
  epubModel({ book, texts: book.pages.map((_, i) => `Mots de la page ${i}`), now: NOW });

/** The pictures as the web renders them: 1600 px on the long side of their box. */
const images = (m: EpubModel) =>
  m.pages.map(p => {
    const k = 1600 / Math.max(p.box.w, p.box.h);
    return { w: Math.round(p.box.w * k), h: Math.round(p.box.h * k) };
  });

describe.each(BOOKS)('the EPUB of a %s book', (_, book) => {
  const m = model(book);
  const n = book.pages.length - 2;
  const endpapers = m.pages.filter(p => p.source.kind === 'endpaper');

  it('has n + 4 pages: the covers, the endpapers facing the first and the last pages, their sides alternating', () => {
    expect(m.pages).toHaveLength(n + 4);
    expect(m.pages.map(p => p.spread).join(' ')).toBe('right left '.repeat(n / 2 + 2).trim());
    const name = (i: number) => `page-${String(i).padStart(3, '0')}`;
    const interior = Array.from({ length: n }, (_, i) => name(i + 1));
    expect(m.pages.map(p => p.name)).toEqual([name(0), 'endpaper-front', ...interior, 'endpaper-back', name(n + 1)]);
    expect(endpapers.map(p => [p.index, p.spread, p.label])).toEqual([
      [1, 'left', 'Garde de devant'],
      [n + 2, 'right', 'Garde de fin'],
    ]);
  });

  it('shows the endpapers’ one picture at the finished size, without words, sound or button', () => {
    for (const p of endpapers) {
      expect(p).toMatchObject({ picture: 'endpaper', text: '', sounds: [], button: null });
      expect(p.box).toEqual(endpaperFaceMm(book));
      expect(p.box).toMatchObject(book.format.trimMm);
    }
    const front = endpapers[0];
    const x = epubPageXhtml(m, front, images(m)[front.index]);
    expect(x).toContain('<img class="mph-picture" src="../images/endpaper.jpg" alt="Garde de devant"');
    expect(x).not.toMatch(/mph-text|<audio|<button|<script|epub:type="cover"/);
  });

  it('declares the endpapers’ picture once, a JPEG; each page in the spine on its side', () => {
    const opf = epubPackageOpf(m, images(m));
    expect(opf.match(/href="images\/endpaper\.jpg" media-type="image\/jpeg"\/>/g)).toHaveLength(1);
    expect(opf.match(/media-type="image\/jpeg"/g)).toHaveLength(n + 3);
    expect(opf).not.toContain('image/png');
    expect(endpapers.map(p => EPUB_PATHS.image(p))).toEqual(['EPUB/images/endpaper.jpg', 'EPUB/images/endpaper.jpg']);
    const spine = [...opf.matchAll(/<itemref idref="([^"]+)" properties="page-spread-(left|right)"\/>/g)];
    expect(spine.map(s => [s[1], s[2]])).toEqual(m.pages.map(p => [p.name, p.spread]));
  });

  it('starts the table of contents at page 1 and ends it at the back cover; lists the endpapers', () => {
    const nav = epubNavXhtml(m);
    const toc = nav.slice(nav.indexOf('<nav epub:type="toc"'), nav.indexOf('</nav>'));
    expect([...toc.matchAll(/<a href="([^"]+)">/g)].map(a => a[1])).toEqual([
      'pages/page-000.xhtml',
      'pages/page-001.xhtml',
      `pages/page-${String(n + 1).padStart(3, '0')}.xhtml`,
    ]);
    expect(nav).toContain('<li><a href="pages/endpaper-front.xhtml">Garde de devant</a></li>');
    expect(nav).toContain('<li><a href="pages/endpaper-back.xhtml">Garde de fin</a></li>');
  });
});
