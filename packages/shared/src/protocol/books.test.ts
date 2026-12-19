// The book's intents as the server reads them (add-book-app): « Envoyer le lien dans le chat » names my book by its
// internal id and nothing else — the card's words are the server's.
import { describe, expect, it } from 'vitest';
import { intents } from './index.js';

const ID = '0b7c5a52-3c1e-4f4e-9d1a-2f6c1b9e8a11';

describe('book:send', () => {
  it('takes a book id', () => {
    expect(intents['book:send'].parse({ bookId: ID })).toEqual({ bookId: ID });
  });
  it('refuses anything but a book id', () => {
    for (const body of [{}, { bookId: 'pipo' }, { bookId: null }, { bookId: 42 }])
      expect(intents['book:send'].safeParse(body).success).toBe(false);
  });
  it('drops what the panel would write of the card itself', () => {
    const read = intents['book:send'].parse({ bookId: ID, title: 'Pipo', url: 'https://books.example/pipo/' });
    expect(read).toEqual({ bookId: ID });
  });
});
