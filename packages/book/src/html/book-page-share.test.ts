// What a book's page tells a link preview and a browser beyond its title (openspec add-book-app, book-publish « Aperçu
// de lien par Open Graph »): the tool's name, the language, the cover's type and words, the colour behind the book,
// the author and the pages count, the icons — the address-free ones on every page, the picture's on the published one.
import { describe, expect, it } from 'vitest';
import type { BookManifest } from '../schema/manifest.js';
import { manifest } from '../test-support.js';
import { bookPage, interiorPageCount } from './book-page.js';
import { BOOK_ICON_SVG, BOOK_SITE_NAME, NIGHT_BLUE, stageColour } from './site.js';

const TRAP = 'Pipo "</title><script>alert(1)</script>" & co';
const links = { url: 'http://books.test/pipo/', image: 'http://books.test/pipo/og.jpg?v=0123abcd' };
const icon = { href: '/_/book-icon-abc.svg', touch: '/_/book-icon-abc-180.png' };
const published = (m: BookManifest = manifest()) =>
  bookPage({
    mode: 'files',
    manifest: m,
    reader: { script: '/_/r.js', style: '/_/r.css' },
    manifestUrl: 'manifest.json',
    icon,
    links,
  }).join('');
const single = (m: BookManifest = manifest()) =>
  bookPage({ mode: 'inline', manifest: m, reader: { code: '', css: '' }, icon: null, links: null }).join('');
const metaOf = (html: string, key: string) =>
  html.match(new RegExp(`<meta (?:name|property)="${key}" content="([^"]*)">`))?.[1];
const solid = (color: string): BookManifest => {
  const m = manifest();
  return { ...m, presentation: { ...m.presentation, background: { kind: 'solid', color, intensity: 'normal' } } };
};

describe('bookPage: what a link preview and a browser read', () => {
  it('names the tool, never the game, in both languages, and the book’s language', () => {
    const fr = published();
    const en = published({ ...manifest(), lang: 'en' });
    expect(metaOf(fr, 'og:site_name')).toBe('Ma Petite Histoire');
    expect(metaOf(en, 'og:site_name')).toBe(BOOK_SITE_NAME);
    expect(metaOf(fr, 'og:locale')).toBe('fr_FR');
    expect(metaOf(en, 'og:locale')).toBe('en_US');
    expect(`${fr}${en}`).not.toMatch(/slopesque/i);
  });

  it('types the preview picture and says it is the cover, the title escaped', () => {
    const fr = published({ ...manifest(), title: TRAP });
    expect(metaOf(fr, 'og:image')).toBe(links.image);
    expect(metaOf(fr, 'og:image:type')).toBe('image/jpeg');
    const alt = 'Couverture de « Pipo &quot;&lt;/title&gt;&lt;script&gt;alert(1)&lt;/script&gt;&quot; &amp; co »';
    expect(metaOf(fr, 'og:image:alt')).toBe(alt);
    expect(metaOf(fr, 'twitter:image:alt')).toBe(alt);
    expect(fr).not.toContain('<script>alert');
    const en = published({ ...manifest(), lang: 'en' });
    expect(metaOf(en, 'og:image:alt')).toBe('Cover of “Pipo le petit nuage”');
  });

  it('colours the page as the book’s background: a solid one’s colour, else the night blue', () => {
    expect(metaOf(published(solid('#f3ede2')), 'theme-color')).toBe('#f3ede2');
    expect(manifest().presentation.background.kind).not.toBe('solid');
    expect(metaOf(published(), 'theme-color')).toBe(NIGHT_BLUE);
    expect(stageColour(solid('#23443a').presentation)).toBe('#23443a');
    expect(stageColour(manifest().presentation)).toBe('#1b2133');
  });

  it('gives the author and the interior pages count as two labelled fields, in the book’s language', () => {
    const m = { ...manifest(), author: 'Léa <b>Martin</b>' };
    const fr = published(m);
    expect([1, 2].map(n => [metaOf(fr, `twitter:label${n}`), metaOf(fr, `twitter:data${n}`)])).toEqual([
      ['Auteur', 'Léa &lt;b&gt;Martin&lt;/b&gt;'],
      ['Pages', '12'],
    ]);
    expect(interiorPageCount(m)).toBe(2 * m.sheets);
    const en = published({ ...m, lang: 'en' });
    expect([metaOf(en, 'twitter:label1'), metaOf(en, 'twitter:label2')]).toEqual(['Author', 'Pages']);
  });

  it('names its icons: the tab’s and Apple’s', () => {
    const html = published();
    expect(html).toContain('<link rel="icon" href="/_/book-icon-abc.svg">');
    expect(html).toContain('<link rel="apple-touch-icon" href="/_/book-icon-abc-180.png">');
  });

  it('writes the address-free tags on every page, the picture’s only with the published addresses', () => {
    const html = single(solid('#dbe8f4'));
    expect(metaOf(html, 'og:site_name')).toBe(BOOK_SITE_NAME);
    expect(metaOf(html, 'og:locale')).toBe('fr_FR');
    expect(metaOf(html, 'theme-color')).toBe('#dbe8f4');
    expect(metaOf(html, 'twitter:data2')).toBe('12');
    expect(html).not.toMatch(/og:image|twitter:image|twitter:card|og:url/);
  });
});

describe('the book’s icon', () => {
  it('is a small SVG of its own: no text, no script, no link, no name', () => {
    expect(BOOK_ICON_SVG).toMatch(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 32 32">/);
    expect(BOOK_ICON_SVG).not.toMatch(/<text|<script|href|<image|<foreignObject|slopesque|histoire/i);
    expect(BOOK_ICON_SVG.length).toBeLessThan(1024);
  });
});
