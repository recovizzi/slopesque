// What `hello.books` gives the publication (book-publish « La publication annoncée par le serveur », « Publication
// indisponible et sa raison »; T-188, F-145d): the reason the output is greyed, in order; its line of help; the books'
// domain; the record of a copy online on this device's clock, never older than the change it carries.
import { BOOK_ERRORS } from '@slopesque/shared';
import { afterEach, describe, expect, it } from 'vitest';
import { useStore } from '../../../app/store';
import { booksDomain, NO_ACCOUNT, NO_SERVER, publishHelp, publishReason, publishRecord } from './hosting';

const hosting = { origin: 'https://livres.example.org', lifetimeDays: 14, maxBytes: 60 << 20, bookLimit: 5 };

afterEach(() => useStore.setState({ clockSkew: 0 }));

describe('the publication from hello.books', () => {
  it('is greyed for no connection, then no account, then a server that publishes none', () => {
    expect(publishReason({ conn: 'reconnecting', signedIn: false, hosting: null })).toBe(NO_SERVER);
    expect(publishReason({ conn: 'ok', signedIn: false, hosting })).toBe(NO_ACCOUNT);
    expect(publishReason({ conn: 'ok', signedIn: true, hosting: null })).toBe(BOOK_ERRORS.off);
    expect(publishReason({ conn: 'ok', signedIn: true, hosting })).toBeNull();
  });

  it('says the days and the domain the server gives', () => {
    expect(publishHelp(hosting)).toBe('Un lien à partager, en ligne 14 jours.');
    expect(publishHelp(null)).toBe('Un lien à partager, en ligne pour un temps.');
    expect(booksDomain(hosting)).toBe('livres.example.org');
    expect(booksDomain(null)).toBeNull();
  });

  it('records a copy online on this device’s clock, never before the change it carries', () => {
    useStore.setState({ clockSkew: 60_000 });
    const online = {
      bookId: '7d1e2c3b-4a5f-4e6d-8c7b-9a0b1c2d3e4f',
      name: 'pipo',
      title: 'Pipo',
      url: 'https://livres.example.org/pipo/',
      bytes: 1,
      publishedAt: Date.parse('2026-12-14T10:00:00Z'),
      expiresAt: Date.parse('2027-01-13T10:00:00Z'),
      buildHash: 'b'.repeat(64),
    };
    expect(publishRecord(online, '2026-12-14T09:00:00.000Z')).toEqual({
      bookId: online.bookId,
      name: 'pipo',
      lastAt: '2026-12-14T09:59:00.000Z',
      lastBuildHash: 'b'.repeat(64),
      expiresAt: '2027-01-13T09:59:00.000Z',
    });
    expect(publishRecord(online, '2026-12-14T09:59:30.000Z').lastAt).toBe('2026-12-14T09:59:30.000Z');
  });
});
