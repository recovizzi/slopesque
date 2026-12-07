// The address limits count and how an HTTP route answers: one definition for the handshake and the routes.
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { UserError } from '../../src/errors.js';
import { clientIp } from '../../src/realtime/client-ip.js';
import { answer } from '../../src/realtime/http-answer.js';

describe('clientIp', () => {
  it('is the first address of X-Forwarded-For behind the proxy, trimmed', () => {
    expect(clientIp({ 'x-forwarded-for': ' 203.0.113.7 , 10.0.0.1' }, '10.0.0.2', true)).toBe('203.0.113.7');
  });
  it('is the connection’s own address without the proxy, whatever the header says', () => {
    expect(clientIp({ 'x-forwarded-for': '203.0.113.7' }, '10.0.0.2', false)).toBe('10.0.0.2');
  });
  it('falls back to the connection’s address when the header is missing or empty', () => {
    expect(clientIp({}, '10.0.0.2', true)).toBe('10.0.0.2');
    expect(clientIp({ 'x-forwarded-for': '' }, '10.0.0.2', true)).toBe('10.0.0.2');
    expect(clientIp({ 'x-forwarded-for': ' , 1.2.3.4' }, '10.0.0.2', true)).toBe('10.0.0.2');
  });
  it('reads a header sent twice as its first line', () => {
    expect(clientIp({ 'x-forwarded-for': ['203.0.113.7, 1.1.1.1', '2.2.2.2'] }, '10.0.0.2', true)).toBe('203.0.113.7');
  });
});

describe('answer', () => {
  const schema = z.object({ n: z.number() });
  it('answers the value of a valid body', async () => {
    expect(await answer(schema, { n: 2 }, async q => q.n * 2)).toEqual({ ok: true, value: 4 });
  });
  it('refuses an invalid body without running', async () => {
    let ran = false;
    expect(await answer(schema, { n: 'x' }, async () => (ran = true))).toEqual({
      ok: false,
      error: 'Demande invalide.',
    });
    expect(ran).toBe(false);
  });
  it('says a UserError and lets an unexpected error through', async () => {
    expect(
      await answer(schema, { n: 1 }, async () => {
        throw new UserError('Non.');
      }),
    ).toEqual({ ok: false, error: 'Non.' });
    await expect(
      answer(schema, { n: 1 }, async () => {
        throw new Error('boom');
      }),
    ).rejects.toThrow('boom');
  });
});
