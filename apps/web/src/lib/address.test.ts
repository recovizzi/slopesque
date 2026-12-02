import { describe, expect, test } from 'vitest';
import { hostOf, protocolOf, readAddress } from './address';

const ok = (url: string) => ({ ok: true, url });
const refused = (text: string) => {
  const r = readAddress(text);
  return r !== null && !r.ok ? r.error : null;
};

describe('readAddress', () => {
  test('empty: nothing', () => {
    expect(readAddress('')).toBeNull();
    expect(readAddress('   ')).toBeNull();
  });
  test('http:// and https:// as written', () => {
    expect(readAddress('https://fr.wikipedia.org/wiki/Tarot')).toEqual(ok('https://fr.wikipedia.org/wiki/Tarot'));
    expect(readAddress(' http://plain.test ')).toEqual(ok('http://plain.test/'));
    expect(readAddress('HTTPS://Example.ORG/a?b=1#c')).toEqual(ok('https://example.org/a?b=1#c'));
  });
  test('a host without a scheme gets https://, with its port and path', () => {
    expect(readAddress('fr.wikipedia.org')).toEqual(ok('https://fr.wikipedia.org/'));
    expect(readAddress('jeux.example/regles?x=1')).toEqual(ok('https://jeux.example/regles?x=1'));
    expect(readAddress('localhost:3000/a')).toEqual(ok('https://localhost:3000/a'));
    expect(readAddress('192.168.1.20:8080')).toEqual(ok('https://192.168.1.20:8080/'));
    expect(readAddress('site.nouvelleextension')).toEqual(ok('https://site.nouvelleextension/')); // any letters
  });
  test('not an address: a word, words, no dot — no search', () => {
    expect(refused('jeux')).toBe(
      "« jeux » n'est pas une adresse (ex. fr.wikipedia.org). La recherche n'est pas disponible pour l'instant.",
    );
    expect(refused('tarot règles')).toMatch(/^« tarot règles » n'est pas une adresse/);
    expect(refused('photo.p')).toMatch(/n'est pas une adresse/);
    expect(refused('https://')).toMatch(/n'est pas une adresse/);
    expect(refused('x'.repeat(60))).toMatch(/^« x{39}… »/);
  });
  test('another scheme: refused', () => {
    for (const s of ['javascript:alert(1)', 'file:///etc/passwd', 'chrome://settings', 'data:text/html,x', 'ftp://a.b'])
      expect(refused(s)).toBe('Seules les adresses http:// et https:// s’ouvrent ici.');
  });
});

test('protocolOf and hostOf', () => {
  expect(protocolOf('https://a.fr/')).toBe('https');
  expect(protocolOf('http://a.fr/')).toBe('http');
  expect(hostOf('https://fr.wikipedia.org/wiki/Tarot')).toBe('fr.wikipedia.org');
  expect(hostOf('pas une adresse')).toBe('pas une adresse');
});
