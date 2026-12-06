// The Roulette over the real server: the wheel drawn by the server, the same for everyone, spun by its host only.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Socket } from 'socket.io-client';
import { type RoomState, type WheelView } from '@slopesque/shared';
import { ask, dbUp, startServer, waitFor, type Server } from './support/server.js';

let srv: Server;
const connect = async () => (await srv.player()).s;
const wheel = (s: Socket, f: (v: WheelView) => boolean) =>
  waitFor(s, e => (e.type === 'wheel' && f(e.wheel) ? e.wheel : undefined), 'wheel update');

describe.skipIf(!dbUp)('Roulette', () => {
  let host: Socket, a: Socket, b: Socket;
  beforeAll(async () => {
    srv = await startServer();
    const key = await srv.room();
    host = await connect();
    a = await connect();
    b = await connect();
    for (const s of [host, a, b]) {
      const j = await ask<RoomState>(s, 'room:join', { key, after: null });
      if (!j.ok) throw new Error(j.error);
    }
    for (const s of [a, b]) await ask(s, 'disk:join');
  });
  afterAll(() => srv?.stop());

  it('the wheel: drawn by the server, the same spin for everyone', async () => {
    await ask(host, 'wheel:set', {
      items: [
        { label: 'Pizza', weight: '' },
        { label: 'Sushi', weight: '' },
      ],
    });
    const sa = wheel(a, w => w.phase === 'spinning'),
      sb = wheel(b, w => w.phase === 'spinning');
    expect((await ask(host, 'wheel:spin')).ok).toBe(true);
    const [wa, wb] = await Promise.all([sa, sb]);
    expect(wa.spin).toEqual(wb.spin);
    expect(await ask(a, 'wheel:spin')).toMatchObject({ ok: false });
  });
});
