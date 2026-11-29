// POST /api/unread, the extension icon's badge (openspec add-unread-badge, « Bulle de l'icône »): the players' messages
// after the last one seen, not mine, not the room's lines; 0 outside my rooms; an unknown code refused and counted as a
// wrong try; limited per account; the same question answered from the cache. Addresses simulated (TRUST_PROXY).
import { spawn, execFileSync, type ChildProcess } from 'node:child_process';
import net from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { io, type Socket } from 'socket.io-client';
import { newCode } from '@slopesque/engines';
import { LIMITS, PROTOCOL_VERSION, UNREAD_CAP, type Ack, type Hello, type RoomState } from '@slopesque/shared';

const PORT = 23187 + Number(process.env.TEST_PORT_OFFSET ?? 0),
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
  CODE_ATTEMPTS_PER_MINUTE: '3',
  TRUST_PROXY: 'true',
};
let server: ChildProcess;
const net10 = () => `10.${[0, 0, 0].map(() => Math.floor(Math.random() * 250)).join('.')}`;
const admin = (...args: string[]) =>
  execFileSync(process.execPath, ['dist/admin.js', ...args], { env, encoding: 'utf8' });
const ask = <T>(s: Socket, ev: string, body: unknown = {}) => s.emitWithAck(ev, body) as Promise<Ack<T>>;

interface Player {
  code: string;
  id: string;
  s: Socket;
}
const sockets: Socket[] = [];
/** A new account, connected from an address of its own (new accounts are counted per address too). */
async function player(): Promise<Player> {
  const code = newCode();
  const s = io(URL, {
    auth: { code, protocol: PROTOCOL_VERSION, version: '0.1.0' },
    transports: ['websocket'],
    reconnection: false,
    forceNew: true,
    extraHeaders: { 'x-forwarded-for': net10() },
  });
  sockets.push(s);
  const hello = await new Promise<Hello>(res => s.once('hello', res));
  return { code, id: hello.account.id, s };
}
const unread = async (body: unknown, ip = net10()) =>
  (
    await fetch(`${URL}/api/unread`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-forwarded-for': ip },
      body: JSON.stringify(body),
    })
  ).json() as Promise<Ack<{ count: number }>>;
const say = async (p: Player, text: string) => {
  const r = await ask<null>(p.s, 'chat:send', { text });
  if (!r.ok) throw new Error(r.error);
};

describe.skipIf(!up)('the icon badge’s count', () => {
  let key = '',
    a: Player,
    b: Player,
    since = 0;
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
    key = admin('rooms:create', '--name', 'unread').match(/[A-Z0-9]{4}-[A-Z0-9]{4}/)![0];
    a = await player();
    b = await player();
    expect((await ask(a.s, 'room:join', { key })).ok).toBe(true); // A first: the host
    const jb = await ask<RoomState>(b.s, 'room:join', { key });
    if (!jb.ok) throw new Error(jb.error);
    since = jb.value.chat.messages.at(-1)!.id; // « B a rejoint le salon. »: what A's panel saw last
  }, 20_000);
  afterAll(() => {
    for (const s of sockets) s.close();
    admin('rooms:delete', key, '--yes');
    server?.kill();
  });

  it("counts the other players' messages, not mine nor the room's lines", async () => {
    await say(b, 'un');
    await say(b, 'deux');
    expect((await ask(a.s, 'activity:choose', { choice: { activity: 'wheel' } })).ok).toBe(true); // « … passe à la Roulette. »
    await say(a, 'moi');
    expect(await unread({ code: a.code, room: key, since })).toEqual({ ok: true, value: { count: 2 } });
    expect(await unread({ code: b.code, room: key, since })).toEqual({ ok: true, value: { count: 1 } }); // A's « moi »
  });

  it('counts from the last id seen, up to UNREAD_CAP', async () => {
    const last = (await ask<RoomState>(a.s, 'room:join', { key })) as { ok: true; value: RoomState };
    const top = last.value.chat.messages.at(-1)!.id;
    expect(await unread({ code: a.code, room: key, since: top })).toEqual({ ok: true, value: { count: 0 } });
    const c = await player();
    expect((await ask(c.s, 'room:join', { key })).ok).toBe(true);
    for (let i = 0; i < 9; i++) await say(c, `c${i}`); // under the chat's limit (10 in 10 s)
    expect(await unread({ code: a.code, room: key, since: top - 1 })).toEqual({ ok: true, value: { count: 9 } }); // C's
    // from before B's arrival: B's 2 and C's 9, 11, counted up to the cap (« 9+ »)
    expect(await unread({ code: a.code, room: key, since: since - 1 })).toEqual({
      ok: true,
      value: { count: UNREAD_CAP },
    });
  });

  it('the same question within a few seconds: the cached answer', async () => {
    const health = (await (await fetch(`${URL}/api/health`)).json()) as { services: { redis: string } };
    if (health.services.redis !== 'ok') return; // no Redis: no cache, every answer fresh (still right)
    const q = { code: a.code, room: key, since };
    expect(await unread(q)).toEqual({ ok: true, value: { count: 2 } }); // asked in the first test: not C's 9 since
  });

  it('0 in a room I am not in, or an unknown room: nothing told about it', async () => {
    const out = await player();
    expect(await unread({ code: out.code, room: key, since: 0 })).toEqual({ ok: true, value: { count: 0 } });
    expect(await unread({ code: a.code, room: 'ZZZZ-ZZZZ', since: 0 })).toEqual({ ok: true, value: { count: 0 } });
  });

  it('refuses a bad request, and an unknown code counts as a wrong try', async () => {
    expect(await unread({ code: a.code, room: key })).toEqual({ ok: false, error: 'Demande invalide.' });
    expect(await unread({ code: a.code, room: key, since: -1 })).toEqual({ ok: false, error: 'Demande invalide.' });
    const ip = net10();
    for (let i = 0; i < 3; i++)
      expect(await unread({ code: newCode(), room: key, since: 0 }, ip)).toEqual({
        ok: false,
        error: 'Code inconnu.',
      });
    expect(await unread({ code: newCode(), room: key, since: 0 }, ip)).toEqual({
      ok: false,
      error: "Trop d'essais : attends une minute.",
    });
    expect((await unread({ code: a.code, room: key, since: 0 }, ip)).ok).toBe(true); // a known code still answers
  });

  it('limited per account (each browser asks once a minute)', async () => {
    const d = await player();
    for (let i = 0; i < LIMITS.unread.count; i++)
      expect((await unread({ code: d.code, room: key, since: i })).ok).toBe(true);
    expect(await unread({ code: d.code, room: key, since: 0 })).toEqual({
      ok: false,
      error: 'Trop de demandes : attends une minute.',
    });
  });
});
