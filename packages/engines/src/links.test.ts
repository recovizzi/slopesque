import { describe, expect, test } from 'vitest';
import { findLinks, youtubeId } from './links.js';

const hrefs = (t: string) => findLinks(t).map(l => l.href);

describe('findLinks', () => {
  test('an address with http(s):// is a link, as written', () => {
    expect(findLinks('va sur https://exemple.test/a?b=1#c ok')).toEqual([
      { start: 7, end: 35, text: 'https://exemple.test/a?b=1#c', href: 'https://exemple.test/a?b=1#c' },
    ]);
  });
  test('a text with a known extension becomes a link, https:// added', () => {
    expect(hrefs('regarde fr.wikipedia.org/wiki/Tarot')).toEqual(['https://fr.wikipedia.org/wiki/Tarot']);
  });
  test('an unknown extension, a file name or a name stay text', () => {
    expect(hrefs('photo.png M.Dupont fichier.xyzzy')).toEqual([]);
  });
  test('an e-mail address is not a link', () => {
    expect(hrefs('écris à lea@exemple.com')).toEqual([]);
  });
  test('the dot, comma or bracket that ends the sentence is not part of the link', () => {
    expect(hrefs('voir exemple.com.')).toEqual(['https://exemple.com']);
    expect(hrefs('(voir exemple.com/a)')).toEqual(['https://exemple.com/a']);
    expect(hrefs('exemple.com, puis autre.org!')).toEqual(['https://exemple.com', 'https://autre.org']);
  });
  test('a bracket opened inside the link stays in it', () => {
    expect(hrefs('https://exemple.com/a_(b)')).toEqual(['https://exemple.com/a_(b)']);
  });
  test('a port and several links', () => {
    expect(hrefs('http://exemple.com:8080/x et exemple.fr')).toEqual([
      'http://exemple.com:8080/x',
      'https://exemple.fr',
    ]);
  });
  test('no link, no result', () => {
    expect(findLinks('bonjour tout le monde')).toEqual([]);
  });
});

describe('findLinks on the address of a book published online (book-publish « Partager après la publication »)', () => {
  test('its address on the books’ domain is one link, its trailing slash kept', () => {
    const url = 'https://livres.exemple.com/pipo-le-petit-nuage/';
    expect(findLinks(url)).toEqual([{ start: 0, end: url.length, text: url, href: url }]);
    expect(hrefs(`${url} `)).toEqual([url]);
  });
  test('an IP address, the development’s, is no link, with http:// or https:// (a host ends with letters)', () => {
    expect(hrefs('http://127.0.0.1:23100/pipo-le-petit-nuage/')).toEqual([]);
    expect(hrefs('https://127.0.0.1:23100/pipo-le-petit-nuage/')).toEqual([]);
  });
  test('a name under .localhost, with http://, is a link: the scheme is not what stops one', () => {
    expect(hrefs('http://livres.localhost:23100/pipo-le-petit-nuage/')).toEqual([
      'http://livres.localhost:23100/pipo-le-petit-nuage/',
    ]);
  });
  test('without its scheme, a .localhost name is text (an extension not in the list)', () => {
    expect(hrefs('livres.localhost:23100/pipo-le-petit-nuage/')).toEqual([]);
  });
});

describe('youtubeId', () => {
  test('reads the id of each address a video has', () => {
    for (const href of [
      'https://youtu.be/dQw4w9WgXcQ',
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=3',
      'https://m.youtube.com/watch?v=dQw4w9WgXcQ',
      'https://music.youtube.com/watch?v=dQw4w9WgXcQ',
      'https://youtube.com/shorts/dQw4w9WgXcQ',
      'https://www.youtube.com/embed/dQw4w9WgXcQ',
      'https://www.youtube.com/live/dQw4w9WgXcQ',
    ])
      expect(youtubeId(href)).toBe('dQw4w9WgXcQ');
  });
  test('is null for another site, a page without a video, or text that is not an address', () => {
    expect(youtubeId('https://exemple.test/watch?v=dQw4w9WgXcQ')).toBeNull();
    expect(youtubeId('https://www.youtube.com/')).toBeNull();
    expect(youtubeId('https://youtu.be/')).toBeNull();
    expect(youtubeId('youtube')).toBeNull();
  });
});
