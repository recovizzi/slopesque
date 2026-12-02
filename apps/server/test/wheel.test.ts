// The Roulette over the real server: the wheel drawn by the server, the same for everyone, spun by its host only.
import { spawn, execFileSync, type ChildProcess } from 'node:child_process';
import net from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { io, type Socket } from 'socket.io-client';
import { newCode } from '@slopesque/engines';
import { waitFor } from './helpers.js';
import { PROTOCOL_VERSION, type Ack, type RoomState, type WheelView } from '@slopesque/shared';

const PORT = 23194 + Number(process.env.TEST_PORT_OFFSET ?? 0),
  URL = `http://localhost:${PORT}`;
const up = await new Promise<boolean>(res => {
  const s = net
    .connect(23432, 'localhost')
    .on('connect', () => {
      s.destroy();
      res(true);
    })
    .on('error', () => res(false));
});
const env = {
  ...process.env,
  PORT: String(PORT),
  PUBLIC_URL: URL,
  LOG_LEVEL: 'warn',
  CODE_ATTEMPTS_PER_MINUTE: '1000',
};
let server: ChildProcess;
const ask = <T>(s: Socket, ev: string, body: unknown = {}) => s.emitWithAck(ev, body) as Promise<Ack<T>>;
const connect = async () => {
  const s = io(URL, {
    auth: { code: newCode(), protocol: PROTOCOL_VERSION, version: '0.1.0' },
    transports: ['websocket'],
    forceNew: true,
  });
  await new Promise(r => s.once('hello', r));
  return s;
};
const wheel = (s: Socket, f: (v: WheelView) => boolean) =>
  waitFor(s, e => (e.type === 'wheel' && f(e.wheel) ? e.wheel : undefined));

describe.skipIf(!up)('Roulette', () => {
  let host: Socket, a: Socket, b: Socket;
  beforeAll(async () => {
    server = spawn(process.execPath, ['dist/main.js'], { env, stdio: 'inherit' });
    for (let i = 0; i < 50; i++) {
      try {
        if ((await fetch(`${URL}/api/health`)).ok) break;
      } catch {
        /* starting */
      }
      await new Promise(r => setTimeout(r, 200));
    }
    const key = execFileSync(process.execPath, ['dist/admin.js', 'rooms:create'], { env, encoding: 'utf8' }).match(
      /[A-Z0-9]{4}-[A-Z0-9]{4}/,
    )![0];
    host = await connect();
    a = await connect();
    b = await connect();
    for (const s of [host, a, b]) {
      const j = await ask<RoomState>(s, 'room:join', { key, after: null });
      if (!j.ok) throw new Error(j.error);
    }
    for (const s of [a, b]) await ask(s, 'disk:join');
  }, 20_000);
  afterAll(() => {
    for (const s of [host, a, b]) s?.close();
    server?.kill();
  });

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
