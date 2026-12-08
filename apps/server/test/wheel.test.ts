// The Roulette over the real server: the wheel drawn by the server, the same for everyone, spun by its host only; its
// round kept for a restart, after a draw and after an edit.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Socket } from 'socket.io-client';
import { type RoomState, type WheelView } from '@slopesque/shared';
import { ask, dbUp, startServer, waitFor, type Server } from './support/server.js';

let srv: Server;
const connect = async () => (await srv.player()).s;
const wheel = (s: Socket, f: (v: WheelView) => boolean) =>
  waitFor(s, e => (e.type === 'wheel' && f(e.wheel) ? e.wheel : undefined), 'wheel update');

describe.skipIf(!dbUp)('Roulette', () => {
  let host: Socket, a: Socket, b: Socket, key: string;
  /** The wheel as the room's rules keep it for a restart. */
  const saved = async () =>
    (await srv.db<[{ wheel: { round?: number } }]>`select rules->'wheel' as wheel from rooms where key = ${key}`)[0]
      .wheel;
  beforeAll(async () => {
    srv = await startServer();
    key = await srv.room();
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
    await ask(host, 'wheel:set-items', {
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

  it('its round kept for a restart: the next one after a draw, the same after an edit', async () => {
    const shown = await wheel(host, w => w.phase === 'result'); // the draw above, at its end
    expect([shown.round, (await saved()).round]).toEqual([1, 2]);
    const items = [
      { label: 'Pizza', weight: '' },
      { label: 'Tacos', weight: '' },
    ];
    const edited = wheel(host, w => w.phase === 'writing');
    expect((await ask(host, 'wheel:set-items', { items })).ok).toBe(true);
    expect([(await edited).round, (await saved()).round]).toEqual([2, 2]);
    expect((await ask(host, 'wheel:set-items', { items: [...items, { label: 'Ramen', weight: '' }] })).ok).toBe(true);
    expect(await saved()).toMatchObject({ round: 2, items: [...items, { label: 'Ramen', weight: '' }] });
  });
});
