// Which addresses lead to a published book (book-publish « Les aperçus de Slopesque suivent le livre »): the books'
// host in any case, http or https, the first segment of the path exactly the name — never a name it only starts.
import { describe, expect, it } from 'vitest';
import { bookNameIn } from '../src/books/book-previews.js';

const HOST = 'books.example';

describe('bookNameIn', () => {
  it('reads the name of every form of a book’s address', () => {
    for (const address of [
      'https://books.example/pipo/',
      'https://books.example/pipo',
      'https://books.example/pipo/#page-3',
      'https://books.example/pipo/?from=chat',
      'https://books.example/pipo/og.jpg?v=abc',
      'http://books.example/pipo/',
      'https://BOOKS.Example/pipo/',
      'HTTPS://books.example:443/pipo/',
    ])
      expect(bookNameIn(address, HOST), address).toBe('pipo');
  });

  it('keeps a name that only starts the same, and the case of the path', () => {
    expect(bookNameIn('https://books.example/pipo-2/', HOST)).toBe('pipo-2');
    expect(bookNameIn('https://books.example/PIPO/', HOST)).toBe('PIPO');
  });

  it('finds no book elsewhere, at the host’s root, or in what is not an address', () => {
    for (const address of [
      'https://other.example/pipo/',
      'https://books.example.evil/pipo/',
      'https://sub.books.example/pipo/',
      'https://books.example:8443/pipo/',
      'ftp://books.example/pipo/',
      'https://books.example/',
      'https://books.example',
      'pas une adresse',
    ])
      expect(bookNameIn(address, HOST), address).toBeNull();
  });

  it('compares the port of a books host that has one', () => {
    expect(bookNameIn('http://127.0.0.1:23100/pipo/', '127.0.0.1:23100')).toBe('pipo');
    expect(bookNameIn('http://127.0.0.1:23101/pipo/', '127.0.0.1:23100')).toBeNull();
  });
});
