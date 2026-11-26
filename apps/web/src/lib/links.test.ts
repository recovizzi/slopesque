import { describe, expect, test } from 'vitest';
import { findLinks } from './links';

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
