// « Reprendre un compte »: three unknown codes from an address, then 5 min to wait (even a right code waits); a right
// code before counts from zero again; checking that a new code is free never counts. Addresses simulated (TRUST_PROXY).
import { newCode } from '@slopesque/engines';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { dbUp, fakeIp, greeted, dial, startServer, type Server } from './support/server.js';

const from = fakeIp();
let srv: Server;
const check = async (code: string, resume: boolean, ip = from) =>
  (
    await fetch(`${srv.URL}/api/account/check`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-forwarded-for': ip },
      body: JSON.stringify({ code, resume }),
    })
  ).json() as Promise<{ ok: boolean; error?: string; value?: { exists: boolean; triesLeft?: number } }>;

describe.skipIf(!dbUp)('a code to take an account back', () => {
  let mine = '';
  beforeAll(async () => {
    srv = await startServer({ env: { TRUST_PROXY: 'true' } });
    mine = newCode();
    const s = dial(srv.URL, { code: mine }); // the account exists
    await greeted(s);
    s.close();
  });
  afterAll(() => srv?.stop());

  it('three unknown codes, then 5 min to wait', async () => {
    expect(await check(newCode(), true)).toMatchObject({ ok: true, value: { exists: false, triesLeft: 2 } });
    expect(await check(newCode(), true)).toMatchObject({ ok: true, value: { exists: false, triesLeft: 1 } });
    expect(await check(mine, true)).toMatchObject({ ok: true, value: { exists: true } }); // the right one: from zero again
    expect(await check(newCode(), true)).toMatchObject({ ok: true, value: { triesLeft: 2 } });
    expect(await check(newCode(), true)).toMatchObject({ ok: true, value: { triesLeft: 1 } });
    expect(await check(newCode(), true)).toMatchObject({
      ok: false,
      error: 'Trois codes inconnus : réessaie dans 5 min.',
    });
    expect((await check(mine, true)).ok).toBe(false); // locked: even the right code waits
    expect((await check(newCode(), false)).ok).toBe(true); // a new code checked as free: still possible (« Repartir de zéro »)
    expect((await check(mine, false)).ok).toBe(false); // … but an existing code isn't told while locked (a probe learns nothing)
    expect(await check(mine, true, `${from}9`)).toMatchObject({ ok: true, value: { exists: true } }); // another address
  });
});
