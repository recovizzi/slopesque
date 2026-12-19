// @vitest-environment happy-dom
// What « Partager » shares and where (share-targets.ts): the page's own address read from its Open Graph (none: no
// button), and each target's share address with the book's title and address encoded in it.
import { afterEach, describe, expect, it } from 'vitest';
import { DICTIONARY } from '../i18n.js';
import { message, opensTab, sharedOf, TARGETS, targetsFor, type Shared } from './share-targets.js';

const BOOK: Shared = {
  title: 'Pipo & le « nuage »',
  url: 'https://books.example/pipo-le-nuage/',
  image: 'https://books.example/pipo-le-nuage/og.jpg?v=abc',
};
const URL_ = encodeURIComponent(BOOK.url);
const TITLE = 'Pipo%20%26%20le%20%C2%AB%20nuage%20%C2%BB';

const hrefs = (s: Shared, touch = true) =>
  Object.fromEntries(targetsFor(s, 'fr', touch).map(({ target, href }) => [target.id, href]));

function page(metas: Record<string, string>, title = 'Le titre de la page') {
  document.head.replaceChildren();
  document.title = title;
  for (const [property, content] of Object.entries(metas)) {
    const m = document.createElement('meta');
    m.setAttribute('property', property);
    m.setAttribute('content', content);
    document.head.append(m);
  }
}

afterEach(() => document.head.replaceChildren());

describe('the share addresses', () => {
  it('puts the title and the address in each documented share address, encoded', () => {
    const fr = encodeURIComponent(message(BOOK, 'fr'));
    expect(message(BOOK, 'fr')).toBe(
      '« Pipo & le « nuage » », un livre à feuilleter : https://books.example/pipo-le-nuage/',
    );
    expect(hrefs(BOOK)).toEqual({
      whatsapp: `https://wa.me/?text=${fr}`,
      sms: `sms:?&body=${fr}`,
      email: `mailto:?subject=${TITLE}&body=${fr}`,
      facebook: `https://www.facebook.com/sharer/sharer.php?u=${URL_}`,
      pinterest: `https://www.pinterest.com/pin/create/button/?url=${URL_}&media=${encodeURIComponent(BOOK.image!)}&description=${TITLE}`,
      telegram: `https://t.me/share/url?url=${URL_}&text=${TITLE}`,
      x: `https://x.com/intent/tweet?text=${TITLE}&url=${URL_}`,
      bluesky: `https://bsky.app/intent/compose?text=${fr}`,
      threads: `https://www.threads.com/intent/post?text=${TITLE}&url=${URL_}`,
    });
    expect(fr).not.toMatch(/[ &«»?#]/);
  });

  it('keeps the menu’s order: messaging first, then the social networks', () => {
    expect(TARGETS.map(t => t.id)).toEqual([
      'whatsapp',
      'sms',
      'email',
      'facebook',
      'pinterest',
      'telegram',
      'x',
      'bluesky',
      'threads',
    ]);
  });

  it('shows the SMS on a phone only, and Pinterest only with a picture to pin', () => {
    expect(Object.keys(hrefs(BOOK, false))).not.toContain('sms');
    expect(Object.keys(hrefs({ ...BOOK, image: null }))).not.toContain('pinterest');
  });

  it('writes the message in the book’s language', () => {
    expect(message(BOOK, 'en')).toBe(
      '“Pipo & le « nuage »”, a book to leaf through: https://books.example/pipo-le-nuage/',
    );
    expect(hrefs(BOOK).email).toContain(encodeURIComponent('un livre à feuilleter'));
    const en = Object.fromEntries(targetsFor(BOOK, 'en', true).map(t => [t.target.id, t.target.name('en')]));
    expect([en.sms, en.email, en.whatsapp]).toEqual(['Text message', 'Email', 'WhatsApp']);
  });

  it('opens a web address in a new tab, hands mailto: and sms: to their app in place', () => {
    const all = hrefs(BOOK);
    expect(opensTab(all.whatsapp!)).toBe(true);
    expect(opensTab(all.email!)).toBe(false);
    expect(opensTab(all.sms!)).toBe(false);
  });
});

describe('what the page shares', () => {
  it('is nothing without an address of its own: the single file, the archive', () => {
    page({ 'og:title': 'Pipo' });
    expect(sharedOf(document)).toBeNull();
  });

  it('is nothing for an address that is not a web one', () => {
    page({ 'og:url': 'javascript:alert(1)' });
    expect(sharedOf(document)).toBeNull();
    page({ 'og:url': 'file:///home/livre.html' });
    expect(sharedOf(document)).toBeNull();
  });

  it('reads the published page’s address, title and picture', () => {
    page({ 'og:url': BOOK.url, 'og:title': BOOK.title, 'og:image': BOOK.image! });
    expect(sharedOf(document)).toEqual(BOOK);
    page({ 'og:url': BOOK.url }, 'Le titre');
    expect(sharedOf(document)).toEqual({ title: 'Le titre', url: BOOK.url, image: null });
  });
});

describe('no mark of the game on the books host', () => {
  it('in the reader’s words and in the share addresses', () => {
    const texts = [
      ...Object.values(DICTIONARY.fr),
      ...Object.values(DICTIONARY.en),
      ...TARGETS.flatMap(t => [t.name('fr'), t.name('en')]),
      ...Object.values(hrefs(BOOK)),
    ];
    for (const text of texts) expect(text).not.toMatch(/slopesque/i);
  });
});
