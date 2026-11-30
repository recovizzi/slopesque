// Black-box test of the built server (dist/): two players in a room made by the admin console, over Socket.IO.
// Needs the development services (`pnpm services:up`); skipped with a message when Postgres can't be reached.
import { spawn, execFileSync, type ChildProcess } from 'node:child_process';
import net from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { io, type Socket } from 'socket.io-client';
import postgres from 'postgres';
import { newCode } from '@slopesque/engines';
import {
  behindSide,
  PRESENCE,
  PROTOCOL_VERSION,
  type Ack,
  type RoomState,
  type SequencedEvent,
} from '@slopesque/shared';
import { loadEnv } from '../src/config/env.js';
const PORT = 23199 + Number(process.env.TEST_PORT_OFFSET ?? 0),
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

const admin = (...args: string[]) =>
  execFileSync(process.execPath, ['dist/admin.js', ...args], { env, encoding: 'utf8' });
const connect = (code: string, protocol = PROTOCOL_VERSION, version: string | null = '0.1.0') =>
  io(URL, {
    auth: { code, protocol, ...(version ? { version } : {}) },
    transports: ['websocket'],
    reconnection: false,
    forceNew: true,
  });
const once = <T>(s: Socket, ev: string) => new Promise<T>(res => s.once(ev, res));
const ask = <T>(s: Socket, ev: string, body: unknown = {}) => s.emitWithAck(ev, body) as Promise<Ack<T>>;
const nextEvent = (s: Socket, type: string) =>
  new Promise<SequencedEvent>(res => {
    const f = (e: SequencedEvent) => {
      if (e.type === type) {
        s.off('event', f);
        res(e);
      }
    };
    s.on('event', f);
  });

describe.skipIf(!up)('realtime', () => {
  let key = '';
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
    key = admin('rooms:create', '--name', 'test').match(/[A-Z0-9]{4}-[A-Z0-9]{4}/)![0];
  }, 20_000);
  afterAll(() => {
    server?.kill();
  });

  it('refuses another protocol both ways, an old extension and a code too short', async () => {
    type Refusal = Error & { data: { reason: string; protocol: number; version: string; minExtension: string } };
    // an older protocol from an extension the minimum (0.1.0) accepts: the page names a version it doesn't have
    const a = connect(newCode(), PROTOCOL_VERSION - 1);
    const p = (await once<Refusal>(a, 'connect_error')).data;
    expect(p).toMatchObject({ reason: 'protocol', protocol: PROTOCOL_VERSION, minExtension: '0.2.0' });
    expect(behindSide(p.protocol, PROTOCOL_VERSION - 1)).toBe('extension');
    // a newer protocol: the refusal says this server's protocol and version (it is the one behind), its minimum as is
    const n = connect(newCode(), PROTOCOL_VERSION + 1, '9.0.0');
    const q = (await once<Refusal>(n, 'connect_error')).data;
    expect(q).toMatchObject({ reason: 'protocol', protocol: PROTOCOL_VERSION, minExtension: '0.1.0' });
    expect(q.version).toMatch(/^\d+\.\d+\.\d+$/);
    expect(behindSide(q.protocol, PROTOCOL_VERSION + 1)).toBe('server');
    const b = connect('ABC');
    expect((await once<Error & { data: { reason: string } }>(b, 'connect_error')).data.reason).toBe('code');
    // an extension older than the server accepts (or saying no version): refused, with where to update
    for (const old of ['0.0.9', null]) {
      const c = connect(newCode(), PROTOCOL_VERSION, old);
      const e = (
        await once<Error & { data: { reason: string; download: string; minExtension: string } }>(c, 'connect_error')
      ).data;
      expect(e).toMatchObject({ reason: 'outdated', minExtension: '0.1.0', protocol: PROTOCOL_VERSION });
      expect(e.download).toMatch(/^https:\/\//);
    }
  });

  it('two players: join, the first hosts, messages, reply, reaction, renew, limits, deletion', async () => {
    const codeA = newCode(),
      codeB = newCode();
    const a = connect(codeA),
      b = connect(codeB);
    const [helloA] = await Promise.all([once<{ account: { id: string; name: string } }>(a, 'hello'), once(b, 'hello')]);
    expect(helloA.account.name).toMatch(/^Joueur /);

    expect(((await ask(a, 'room:check', { key: 'ZZZZ-ZZZZ' })) as { value: string }).value).toBe('unknown');
    const ja = await ask<RoomState>(a, 'room:join', { key: key.toLowerCase(), after: null });
    if (!ja.ok) throw new Error(ja.error);
    expect(ja.value.hostId).toBe(helloA.account.id);
    expect(ja.value.chat.start).toBe('begin');
    expect(ja.value.chat.messages.at(-1)?.text).toMatch(/rejoint le salon/);

    const seen = nextEvent(a, 'member');
    const jb = await ask<RoomState>(b, 'room:join', { key, after: null });
    expect(jb.ok && jb.value.members.length).toBe(2);
    expect((await seen).type).toBe('member');

    const got = nextEvent(b, 'message');
    expect((await ask(a, 'chat:send', { replyTo: null, text: 'salut, va sur example.com', mentions: [] })).ok).toBe(
      true,
    );
    const m = (await got) as Extract<SequencedEvent, { type: 'message' }>;
    expect(m.message.text).toBe('salut, va sur example.com');
    expect(m.message.from).toBe(helloA.account.id);

    const reply = nextEvent(a, 'message');
    await ask(b, 'chat:send', { text: 'ok', replyTo: m.message.id, mentions: [] });
    const r = (await reply) as Extract<SequencedEvent, { type: 'message' }>;
    expect(r.message.reply).toMatchObject({ id: m.message.id, gone: false });

    const reacted = nextEvent(a, 'reactions');
    await ask(b, 'chat:react', { id: m.message.id, emoji: '👍' });
    expect(((await reacted) as Extract<SequencedEvent, { type: 'reactions' }>).reactions['👍']).toHaveLength(1);

    // a join with the device's last message: only what follows it (and the last ones kept, refreshed), not a page
    const again = await ask<RoomState>(b, 'room:join', { key, after: r.message.id });
    expect(again.ok && again.value.chat.since).toBe(0); // fewer than 30 messages: the whole chat refreshed
    expect(again.ok && again.value.chat.messages.find(x => x.id === m.message.id)?.reactions['👍']).toHaveLength(1);
    const full = await ask<RoomState>(b, 'room:join', { key, after: null });
    expect(full.ok && full.value.chat.since).toBeNull(); // the page replaces what the device had

    // renew: the same account under a new code; the old one is refused for ever
    const renewed = newCode();
    expect((await ask(a, 'account:renew', { code: renewed })).ok).toBe(true);
    const old = connect(codeA);
    expect((await once<Error & { data: { reason: string } }>(old, 'connect_error')).data.reason).toBe('retired');
    const back = connect(renewed);
    expect((await once<{ account: { id: string } }>(back, 'hello')).account.id).toBe(helloA.account.id);
    expect(
      (
        (await ask<{ exists: boolean; retired: boolean }>(b, 'account:find', { code: codeA, resume: false })) as {
          value: { retired: boolean };
        }
      ).value.retired,
    ).toBe(true);
    back.close();

    // sending limit: 10 messages per 10 s (2 already sent by a and b: a has sent 1)
    const results = [];
    for (let i = 0; i < 11; i++)
      results.push(await ask(a, 'chat:send', { replyTo: null, text: `m${i}`, mentions: [] }));
    expect(results.filter(x => !x.ok).map(x => !x.ok && x.error)).toContain('Doucement : trop de messages.');

    // the admin deletes the room: the players hear it
    const gone = once<{ key: string }>(a, 'room-gone');
    admin('rooms:delete', key, '--yes');
    expect((await gone).key).toBe(key);
    a.close();
    b.close();
  }, 30_000);

  it('the last seen of a member is written when his grace ends (once away, not while he is back)', async () => {
    const room = admin('rooms:create', '--name', 'seen').match(/[A-Z0-9]{4}-[A-Z0-9]{4}/)![0];
    const a = connect(newCode());
    const hello = await once<{ account: { id: string } }>(a, 'hello');
    expect((await ask(a, 'room:join', { key: room, after: null })).ok).toBe(true);
    const sql = postgres(loadEnv().DATABASE_URL, { max: 1, onnotice: () => {} });
    const seenAt = async () =>
      (
        await sql<{ at: Date; joined: Date }[]>`
      select last_seen_at as at, joined_at as joined from room_members where account_id = ${hello.account.id}`
      )[0]!;
    try {
      const joined = (await seenAt()).joined.getTime();
      await new Promise(r => setTimeout(r, 1200));
      const left = Date.now();
      a.close();
      await new Promise(r => setTimeout(r, PRESENCE.graceMs - 3000));
      expect((await seenAt()).at.getTime()).toBe(joined); // still in its grace: nothing written
      await new Promise(r => setTimeout(r, 4500));
      const at = (await seenAt()).at.getTime();
      expect(at).toBeGreaterThanOrEqual(left - 300); // the moment he left, not the join date
      expect(at).toBeLessThan(left + 2000);
    } finally {
      await sql.end();
      admin('rooms:delete', room, '--yes');
    }
  }, 30_000);
});

if (!up) console.warn('Tests temps réel sautés : Postgres injoignable (pnpm services:up).');
