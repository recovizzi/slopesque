import { describe, expect, test } from 'vitest';
import { hostOf, protocolOf, readAddress, searchUrl } from './address';

const secure = (url: string) => ({ ok: true, url, fallback: null });
const both = (url: string) => ({ ok: true, url, fallback: url.replace(/^https:/, 'http:') });
const searched = (text: string) => readAddress(text) as { url: string };

describe('readAddress', () => {
  test('empty: nothing', () => {
    expect(readAddress('')).toBeNull();
    expect(readAddress('   ')).toBeNull();
  });
  test('https:// as written, no fallback', () => {
    expect(readAddress('https://fr.wikipedia.org/wiki/Tarot')).toEqual(secure('https://fr.wikipedia.org/wiki/Tarot'));
    expect(readAddress('HTTPS://Example.ORG/a?b=1#c')).toEqual(secure('https://example.org/a?b=1#c'));
  });
  test('http://: opened in https first, the http address in fallback', () => {
    expect(readAddress(' http://plain.test ')).toEqual(both('https://plain.test/'));
    expect(readAddress('http://www.humanite.fr/')).toEqual({
      ok: true,
      url: 'https://www.humanite.fr/',
      fallback: 'http://www.humanite.fr/',
    });
    expect(readAddress('http://localhost:8080/a?x#y')).toEqual(both('https://localhost:8080/a?x#y'));
  });
  test('a host without a scheme: https://, http:// in fallback, with its port and path', () => {
    expect(readAddress('fr.wikipedia.org')).toEqual(both('https://fr.wikipedia.org/'));
    expect(readAddress('jeux.example/regles?x=1')).toEqual(both('https://jeux.example/regles?x=1'));
    expect(readAddress('localhost:3000/a')).toEqual(both('https://localhost:3000/a'));
    expect(readAddress('192.168.1.20:8080')).toEqual(both('https://192.168.1.20:8080/'));
    expect(readAddress('site.nouvelleextension')).toEqual(both('https://site.nouvelleextension/')); // any letters
  });
  test('not an address (a word, words, no dot, no host): a Google search of the text, igu=1', () => {
    expect(readAddress('jeux')).toEqual(secure('https://www.google.com/search?q=jeux&igu=1'));
    expect(searched('tarot règles').url).toBe('https://www.google.com/search?q=tarot+r%C3%A8gles&igu=1');
    expect(searched('photo.p').url).toBe(searchUrl('photo.p'));
    expect(searched('https://').url).toBe(searchUrl('https://'));
    expect(searched('c++ & co?').url).toBe('https://www.google.com/search?q=c%2B%2B+%26+co%3F&igu=1');
    expect(new URL(searched('a b').url).searchParams.get('q')).toBe('a b');
  });
  test('another scheme (no space): refused', () => {
    for (const s of ['javascript:alert(1)', 'file:///etc/passwd', 'chrome://settings', 'data:text/html,x', 'ftp://a.b'])
      expect(readAddress(s)).toEqual({ ok: false, error: 'Seules les adresses http:// et https:// s’ouvrent ici.' });
  });
});

test('protocolOf and hostOf', () => {
  expect(protocolOf('https://a.fr/')).toBe('https');
  expect(protocolOf('http://a.fr/')).toBe('http');
  expect(hostOf('https://fr.wikipedia.org/wiki/Tarot')).toBe('fr.wikipedia.org');
  expect(hostOf('pas une adresse')).toBe('pas une adresse');
});
