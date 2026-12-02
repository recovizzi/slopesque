// The Navigateur's steps after a failure of its frame (attempt.ts): a refused page opened again once with the bypass,
// the http fallback of an https address, the card shown.
import { describe, expect, test } from 'vitest';
import { afterFailure, NO_ATTEMPT, type Attempt, type Seen } from './attempt';

const HTTPS = 'https://neverssl.com/',
  HTTP = 'http://neverssl.com/';
const failed = (url: string, detail = 'net::ERR_CONNECTION_REFUSED'): Seen => ({ kind: 'failed', url, detail });
const refused = (url: string): Seen => ({ kind: 'refused', url, detail: 'net::ERR_BLOCKED_BY_RESPONSE' });
const mixed = (url: string): Seen => ({ kind: 'mixed', url, detail: '' });
const pending: Attempt = { fallback: HTTP, first: null };

describe('a refused page', () => {
  test('the bypass given: opened again by the app, once per address', () => {
    expect(afterFailure(refused('https://a.fr/'), NO_ATTEMPT, null, true).next).toEqual({ reopen: 'https://a.fr/' });
    expect(afterFailure(refused('https://a.fr/x'), NO_ATTEMPT, 'https://a.fr/', true).next).toEqual({
      reopen: 'https://a.fr/x',
    });
    expect(afterFailure(refused('https://a.fr/'), NO_ATTEMPT, 'https://a.fr/', true)).toEqual({
      next: { show: { ...refused('https://a.fr/'), httpsFailed: false } },
      attempt: NO_ATTEMPT,
    });
  });
  test('without the bypass: the card at once', () => {
    expect(afterFailure(refused('https://a.fr/'), NO_ATTEMPT, null, false).next).toEqual({
      show: { ...refused('https://a.fr/'), httpsFailed: false },
    });
  });
  test('reopened before the http fallback (the attempt kept)', () => {
    expect(afterFailure(refused(HTTPS), pending, null, true)).toEqual({ next: { reopen: HTTPS }, attempt: pending });
  });
});

describe('an http address opened in https first', () => {
  test('the https one fails (network, certificate, name…): the http one tried', () => {
    for (const detail of [
      'net::ERR_CONNECTION_REFUSED',
      'net::ERR_CERT_COMMON_NAME_INVALID',
      'net::ERR_NAME_NOT_RESOLVED',
    ])
      expect(afterFailure(failed(HTTPS, detail), pending, null, true)).toEqual({
        next: { load: HTTP },
        attempt: { fallback: null, first: failed(HTTPS, detail) },
      });
  });
  test('both fail: the http one’s card (mixed content under https), saying https failed too', () => {
    const at = { fallback: null, first: failed(HTTPS) };
    expect(afterFailure(mixed(HTTP), at, null, false)).toEqual({
      next: { show: { ...mixed(HTTP), httpsFailed: true } },
      attempt: NO_ATTEMPT,
    });
    expect(afterFailure(failed(HTTP, 'net::ERR_TIMED_OUT'), at, null, true).next).toEqual({
      show: { ...failed(HTTP, 'net::ERR_TIMED_OUT'), httpsFailed: true },
    });
  });
  test('the https one refused (without the bypass, or after its reopening): http tried, then its refusal shown', () => {
    const first = afterFailure(refused(HTTPS), pending, null, false);
    expect(first).toEqual({ next: { load: HTTP }, attempt: { fallback: null, first: refused(HTTPS) } });
    expect(afterFailure(mixed(HTTP), first.attempt, null, false).next).toEqual({
      show: { ...refused(HTTPS), httpsFailed: false },
    });
    expect(afterFailure(refused(HTTPS), pending, HTTPS, true).next).toEqual({ load: HTTP });
  });
  test('no fallback (an https address typed, a search): the card', () => {
    expect(afterFailure(failed(HTTPS), NO_ATTEMPT, null, true).next).toEqual({
      show: { ...failed(HTTPS), httpsFailed: false },
    });
  });
});
