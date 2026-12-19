// The EPUB's text files, read back by their structure on the fixture books.
import { describe, expect, it } from 'vitest';
import { fixtureBook } from '../fixtures.js';
import { SHAPES } from '../schema/format.js';
import type { Book } from '../schema/book.js';
import { EMPTY_SOUND_PLAN, type SoundPlan } from '../schema/sound.js';
import { choosePageTurn } from '../sound/edit.js';
import { book as plainBook, sound, ulid } from '../test-support.js';
import { EPUB_CONTAINER, EPUB_PATHS } from './files.js';
import { EPUB_SIDES, epubModel, epubTarget, type EpubImage, type EpubModel, type EpubPage } from './model.js';
import { epubClosingFiles, epubPackageOpf } from './opf.js';
import { epubNavXhtml, epubPageXhtml } from './xhtml.js';

const NOW = new Date('2026-12-14T10:11:12.345Z');
const TRAP = '</p><script>alert(1)</script> & « nuage »\u0007';

/** A book with sounds: « Forêt » looping on page 2, « Mouette » once on page 3 and with « Forêt » on page 4. */
function withSounds(book: Book): Book {
  const forest = { ...sound('ambiance', ulid(1)), volume: 0.5 };
  const gull = sound('effect', ulid(2));
  const unused = sound('effect', ulid(3));
  const cue = (n: number, ambiance: string | null, effect: string | null) => ({
    pageId: book.pages[n].id,
    ambianceSoundId: ambiance,
    silence: false,
    effectSoundId: effect,
  });
  return {
    ...book,
    sound: {
      ...book.sound,
      defaultVolume: 0.8,
      sounds: [forest, gull, unused],
      cues: [cue(2, forest.id, null), cue(3, null, gull.id), cue(4, forest.id, gull.id)],
    },
  };
}

const model = (book: Book): EpubModel =>
  epubModel({
    book,
    texts: book.pages.map((_, i) => (i === 1 ? TRAP : i === 2 ? 'Il pleut.\nPlic !' : '')),
    now: NOW,
  });

/** A page's picture at its box's long side `side`, as the web would render it. */
const sizeOf = (box: { w: number; h: number }, side: number) => {
  const k = side / Math.max(box.w, box.h);
  return { w: Math.round(box.w * k), h: Math.round(box.h * k) };
};
const jpegs = (m: EpubModel): EpubImage[] => m.pages.map(p => sizeOf(p.box, 1600));

const attr = (xml: string, re: RegExp) => [...xml.matchAll(re)].map(x => x[1]);

/** The EPUB page showing the book's page at `index`. */
const page = (m: EpubModel, index: number): EpubPage => {
  const found = m.pages.find(p => p.source.kind === 'page' && p.source.index === index);
  if (!found) throw new Error(`no page ${index}`);
  return found;
};

describe('the EPUB model', () => {
  it.each(SHAPES)('places every page of the %s book on its side, covers and endpapers included', shape => {
    const m = model(fixtureBook(shape).book);
    expect(m.pages.map(p => (p.source.kind === 'page' ? p.source.role : p.source.side))).toEqual([
      'cover-front',
      'front',
      'interior',
      'interior',
      'interior',
      'interior',
      'back',
      'cover-back',
    ]);
    expect(m.pages.map(p => p.spread).join(' ')).toBe('right left right left right left right left');
    expect(m.pages.map(p => p.index)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect(m.pages.map(p => p.label)).toEqual([
      'Couverture',
      'Garde de devant',
      'Page 1',
      'Page 2',
      'Page 3',
      'Page 4',
      'Garde de fin',
      'Quatrième de couverture',
    ]);
  });

  it('shows the finished page, the covers their board; the sides come from the render targets', () => {
    const b = fixtureBook('portrait').book;
    expect(page(model(b), 1).box).toMatchObject({ w: 203, h: 254 });
    expect(page(model(b), 0).box).toMatchObject({ w: 203 + 3.5, h: 254 + 7 });
    expect(EPUB_SIDES).toEqual([1600, 2048]);
    expect(epubTarget(1600)).toBe('epub');
    expect(epubTarget(2048)).toBe('epub-large');
  });

  it('dates the build to the second (dcterms:modified) and keeps the sounds the pages play, once each', () => {
    const m = model(withSounds(fixtureBook('square').book));
    expect(m.modified).toBe('2026-12-14T10:11:12Z');
    expect(m.date).toBe('2026-12-14');
    expect(m.sounds.map(s => s.name)).toEqual(['Forêt', 'Mouette']);
    expect(page(m, 2).sounds).toEqual([{ sound: m.sounds[0], loop: true, volume: 0.4 }]);
    expect(page(m, 4).sounds.map(u => u.loop)).toEqual([true, false]);
    expect(() => epubModel({ book: fixtureBook('square').book, texts: [], now: NOW })).toThrow();
  });

  it.each(SHAPES)('puts the %s book’s sound button in the outer bottom corner, outside the safety zone', shape => {
    const m = model(withSounds(fixtureBook(shape).book));
    for (const p of m.pages.filter(q => q.button)) {
      const b = p.button!;
      const s = p.safe;
      const apart = b.x >= s.x + s.w || b.x + b.w <= s.x || b.y >= s.y + s.h || b.y + b.h <= s.y;
      expect(apart).toBe(true);
      expect(b.x >= 0 && b.y >= 0 && b.x + b.w <= p.box.w && b.y + b.h <= p.box.h).toBe(true);
      expect(b.y + b.h).toBeGreaterThan(s.y + s.h);
      expect(p.spread === 'right' ? b.x > s.x + s.w / 2 : b.x < s.x).toBe(true);
      expect(b.w).toBeGreaterThan(2);
    }
  });
});

describe('the EPUB’s files', () => {
  const m = model(withSounds(fixtureBook('square').book));
  const images = jpegs(m);
  /** The XHTML of the EPUB page showing the book's page at `index`. */
  const xhtml = (index: number) => epubPageXhtml(m, page(m, index), images[page(m, index).index]);

  it('names the package from the container', () => {
    expect(EPUB_CONTAINER).toContain(`full-path="${EPUB_PATHS.package}"`);
    expect(epubClosingFiles(m, images).map(f => f.path)).toContain(EPUB_PATHS.package);
  });

  it('writes the package’s metadata, fixed layout and spreads', () => {
    const opf = epubPackageOpf(m, images);
    for (const s of [
      '<meta property="rendition:layout">pre-paginated</meta>',
      '<meta property="rendition:spread">landscape</meta>',
      '<dc:title>Pipo le petit nuage</dc:title>',
      '<dc:creator id="author">gente personne</dc:creator>',
      '<dc:language>fr</dc:language>',
      `<dc:identifier id="book-id">urn:x-mph:${fixtureBook('square').book.id}</dc:identifier>`,
      '<meta property="dcterms:modified">2026-12-14T10:11:12Z</meta>',
    ])
      expect(opf).toContain(s);
    expect(attr(opf, /<itemref idref="[^"]+" properties="page-spread-(left|right)"\/>/g)).toEqual(
      m.pages.map(p => p.spread),
    );
  });

  it('declares every file once with its type, the cover picture as such; nothing else', () => {
    const opf = epubPackageOpf(m, images);
    const hrefs = attr(opf, / href="([^"]+)"/g).map(h => `EPUB/${h}`);
    const written = new Set(
      [
        ...epubClosingFiles(m, images).map(f => f.path),
        ...m.pages.flatMap(p => [EPUB_PATHS.page(p), EPUB_PATHS.image(p)]),
        ...m.sounds.map(s => EPUB_PATHS.sound(s)),
      ].filter(p => p !== EPUB_PATHS.package && p !== EPUB_PATHS.container),
    );
    expect(new Set(hrefs)).toEqual(written);
    expect(hrefs).toHaveLength(written.size);
    expect(opf).toContain('href="images/page-000.jpg" media-type="image/jpeg" properties="cover-image"/>');
    expect(opf).toContain('href="images/page-001.jpg" media-type="image/jpeg"/>');
    expect(opf.match(/media-type="image\/[^"]+"/g)).toHaveLength(m.pages.length - 1);
    expect(opf).not.toContain('image/png');
    expect(opf.match(/media-type="audio\/mpeg"/g)).toHaveLength(2);
    expect(opf.match(/properties="scripted"/g)).toHaveLength(3);
  });

  it('gives each page its viewport, its picture, its words hidden and escaped', () => {
    const one = xhtml(1);
    expect(one).toContain(`<meta name="viewport" content="width=${images[2].w}, height=${images[2].h}"/>`);
    expect(one).toContain(
      `<img class="mph-picture" src="../images/page-001.jpg" alt="Page 1" width="1600" height="1600"/>`,
    );
    expect(one).toContain(
      '<div class="mph-text">\n<p>&lt;/p&gt;&lt;script&gt;alert(1)&lt;/script&gt; &amp; « nuage »</p>\n</div>',
    );
    expect(one).not.toContain('<script');
    expect(xhtml(2)).toContain('<p>Il pleut.</p>\n<p>Plic !</p>');
    expect(xhtml(3)).not.toContain('mph-text');
  });

  it('gives a page that plays a sound its audio and its button, never autoplay; the others none', () => {
    const two = xhtml(2);
    expect(two).toMatch(
      /<audio class="mph-audio" src="..\/audio\/[0-9a-z]+\.mp3" preload="none" loop="loop" data-volume="0.4"><\/audio>/,
    );
    expect(two).toContain(
      '<button type="button" class="mph-sound" hidden="hidden" aria-label="Écouter le son de la page"',
    );
    expect(two).toContain('<script src="../js/sound.js"></script>');
    const four = xhtml(4);
    expect(four.match(/<audio /g)).toHaveLength(2);
    expect(four.match(/ loop="loop"/g)).toHaveLength(1);
    for (const p of m.pages) expect(epubPageXhtml(m, p, images[p.index])).not.toMatch(/autoplay/);
    for (const n of [1, 5]) expect(xhtml(n)).not.toMatch(/<audio|<button|<script/);
  });

  it('a book without sound has no script nor audio', () => {
    const quiet = model(fixtureBook('landscape').book);
    expect(epubClosingFiles(quiet, jpegs(quiet)).map(f => f.path)).not.toContain(EPUB_PATHS.script);
    expect(epubPackageOpf(quiet, jpegs(quiet))).not.toMatch(/scripted|audio\/mpeg|application\/javascript/);
  });

  it('navigates to the cover, the beginning and the end; lists the pages', () => {
    const nav = epubNavXhtml(m);
    expect(nav).toContain('<nav epub:type="toc" id="toc">');
    const toc = nav.slice(nav.indexOf('<nav epub:type="toc"'), nav.indexOf('</nav>'));
    expect(attr(toc, /<a href="([^"]+)">/g)).toEqual([
      'pages/page-000.xhtml',
      'pages/page-001.xhtml',
      'pages/page-005.xhtml',
    ]);
    expect(attr(toc, /">([^<]+)<\/a>/g)).toEqual(['Couverture', 'Début', 'Fin']);
    expect(nav.match(/<li>/g)).toHaveLength(3 + 2 + 8);
    expect(epubPackageOpf(m, images)).toContain(
      'href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>',
    );
  });

  it('speaks the book’s language', () => {
    const b = { ...withSounds(fixtureBook('square').book), language: 'en' as const };
    const en = model(b);
    expect(en.pages.map(p => p.label).at(-1)).toBe('Back cover');
    expect(en.pages.filter(p => p.source.kind === 'endpaper').map(p => p.label)).toEqual([
      'Front endpaper',
      'Back endpaper',
    ]);
    expect(epubNavXhtml(en)).toContain('>Beginning</a>');
    expect(epubPageXhtml(en, page(en, 2), jpegs(en)[page(en, 2).index])).toContain(
      `aria-label="Play the page&#39;s sound"`,
    );
    expect(epubPackageOpf(en, jpegs(en))).toContain('<dc:language>en</dc:language>');
  });
});

describe('the EPUB and the page turn’s sound', () => {
  it('is left as it is: a sound only the page turn plays is not in it', () => {
    const door = { ...sound('effect', ulid(1)), name: 'Porte', durationS: 1.2 };
    const plan: SoundPlan = { ...EMPTY_SOUND_PLAN, sounds: [door, sound('ambiance', ulid(3))] };
    const b = plainBook();
    const epub = (p: SoundPlan) =>
      epubModel({ book: { ...b, sound: p }, texts: b.pages.map(() => ''), now: new Date(0) });
    expect(epub(choosePageTurn(plan, door.id))).toEqual(epub(plan));
    expect(epub(choosePageTurn(plan, door.id)).sounds).toEqual([]);
  });
});
