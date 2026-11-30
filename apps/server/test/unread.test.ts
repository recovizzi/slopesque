// POST /api/unread, the extension icon's badge (openspec add-unread-badge, « Bulle de l'icône »): the players' messages
// after the last one seen, not mine, not the room's lines, and those of them that mention the asking account (up to the
// cap, even after many plain ones: a member's mention, « @everyone », an « @activity » that holds it, a reply to its
// message); whether the room is in a game; 0 outside my rooms; an unknown code refused and
// counted as a wrong try; limited per account; the same question answered from the cache, per account. Addresses
// simulated (TRUST_PROXY).
import { spawn, execFileSync, type ChildProcess } from 'node:child_process';
import net from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { io, type Socket } from 'socket.io-client';
import { newCode } from '@slopesque/engines';
import {
  LIMITS,
  PROTOCOL_VERSION,
  UNREAD_CAP,
  type Ack,
  type Hello,
  type RoomState,
  type UnreadAnswer,
} from '@slopesque/shared';

const PORT = 23186 + Number(process.env.TEST_PORT_OFFSET ?? 0),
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
  name: string;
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
  return { code, id: hello.account.id, name: hello.account.name, s };
}
const unread = async (body: unknown, ip = net10()) =>
  (
    await fetch(`${URL}/api/unread`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-forwarded-for': ip },
      body: JSON.stringify(body),
    })
  ).json() as Promise<Ack<UnreadAnswer>>;
/** An answer: `count` players' messages, none mentioning me, the room in a game unless said otherwise. */
const counted = (count: number, more: Partial<UnreadAnswer> = {}) => ({
  ok: true,
  value: { count, mentions: 0, inGame: true, ...more },
});
const NOTHING = counted(0, { inGame: false });
const say = async (p: Player, text: string, mentions: unknown[] = []) => {
  const r = await ask<null>(p.s, 'chat:send', { replyTo: null, text, mentions });
  if (!r.ok) throw new Error(r.error);
};
/** `p` mentions `who` at the start of a message. */
const mention = (p: Player, who: Player, text: string) => say(p, `@${who.name} ${text}`, [{ id: who.id, at: 0 }]);
/** The room's last message id, as `p` sees it. */
const lastId = async (p: Player, key: string) => {
  const r = await ask<RoomState>(p.s, 'room:join', { key, after: null });
  if (!r.ok) throw new Error(r.error);
  return r.value.chat.messages.at(-1)!.id;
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
    expect((await ask(a.s, 'room:join', { key, after: null })).ok).toBe(true); // A first: the host
    const jb = await ask<RoomState>(b.s, 'room:join', { key, after: null });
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
    expect(await unread({ code: a.code, room: key, since })).toEqual(counted(2));
    expect(await unread({ code: b.code, room: key, since })).toEqual(counted(1)); // A's « moi »
  });

  it('counts from the last id seen, up to UNREAD_CAP', async () => {
    const top = await lastId(a, key);
    expect(await unread({ code: a.code, room: key, since: top })).toEqual(counted(0));
    const c = await player();
    expect((await ask(c.s, 'room:join', { key, after: null })).ok).toBe(true);
    for (let i = 0; i < 9; i++) await say(c, `c${i}`); // under the chat's limit (10 in 10 s)
    expect(await unread({ code: a.code, room: key, since: top - 1 })).toEqual(counted(9)); // C's
    // from before B's arrival: B's 2 and C's 9, 11, counted up to the cap (« 9+ »)
    expect(await unread({ code: a.code, room: key, since: since - 1 })).toEqual(counted(UNREAD_CAP));
  });

  it('the same question within a few seconds: the cached answer', async () => {
    const health = (await (await fetch(`${URL}/api/health`)).json()) as { services: { redis: string } };
    if (health.services.redis !== 'ok') return; // no Redis: no cache, every answer fresh (still right)
    const q = { code: a.code, room: key, since };
    expect(await unread(q)).toEqual(counted(2)); // asked in the first test: not C's 9 since
  });

  it('0 in a room I am not in, or an unknown room: nothing told about it', async () => {
    const out = await player();
    expect(await unread({ code: out.code, room: key, since: 0 })).toEqual(NOTHING);
    expect(await unread({ code: a.code, room: 'ZZZZ-ZZZZ', since: 0 })).toEqual(NOTHING);
  });

  it('the messages that mention me, the room in the Chat or in a game; another member is not mentioned', async () => {
    const e = await player(),
      f = await player();
    for (const p of [e, f]) expect((await ask(p.s, 'room:join', { key, after: null })).ok).toBe(true);
    expect((await ask(a.s, 'activity:choose', { choice: { activity: 'chat' } })).ok).toBe(true);
    const top = await lastId(a, key);
    await say(e, 'rien pour toi');
    const plain = await lastId(a, key); // only the mention after it
    await mention(e, a, 'tu viens ?');
    const one = { mentions: 1 };
    expect(await unread({ code: a.code, room: key, since: top })).toEqual(counted(2, { ...one, inGame: false }));
    // B is asked the same room and mark: his own answer (the cache is per account), mentioning nobody
    expect(await unread({ code: b.code, room: key, since: top })).toEqual(counted(2, { inGame: false }));
    expect((await ask(a.s, 'activity:choose', { choice: { activity: 'wheel' } })).ok).toBe(true);
    expect(await unread({ code: a.code, room: key, since: plain })).toEqual(counted(1, one));
    // a mention after more plain messages than the cap: still found (the mentions first), the count « 9+ » (asked from
    // the line « … passe au Chat. », top: not a question already answered and cached)
    for (let i = 0; i < 6; i++) await say(f, `f${i}`);
    for (let i = 0; i < 4; i++) await say(e, `e${i}`);
    await mention(f, a, 'et maintenant ?');
    expect(await unread({ code: a.code, room: key, since: top - 1 })).toEqual(counted(UNREAD_CAP, { mentions: 2 }));
    expect(await unread({ code: e.code, room: key, since: plain })).toEqual(counted(7)); // F's 7, not his own
  });

  it('« @everyone », and « @activity » whose frozen participants hold me: found after more plain messages than the cap', async () => {
    const g = await player(),
      h = await player(),
      i = await player();
    for (const p of [g, h, i]) expect((await ask(p.s, 'room:join', { key, after: null })).ok).toBe(true);
    const top = await lastId(g, key); // in the Roulette (a community activity): the participants are those present
    for (let n = 0; n < 6; n++) await say(h, `h${n}`);
    for (let n = 0; n < 4; n++) await say(i, `i${n}`);
    await say(h, '@everyone ça commence', [{ special: 'everyone', at: 0 }]);
    await say(i, '@activity à vous', [{ special: 'activity', at: 0 }]); // G present: frozen among its participants
    expect(await unread({ code: g.code, room: key, since: top })).toEqual(counted(UNREAD_CAP, { mentions: 2 }));
  });

  it('a reply to my message is a mention of me: found after more plain messages than the cap', async () => {
    const j = await player(),
      k = await player(),
      l = await player();
    for (const p of [j, k, l]) expect((await ask(p.s, 'room:join', { key, after: null })).ok).toBe(true);
    await say(j, 'qui joue ?');
    const mine = await lastId(j, key);
    for (let n = 0; n < 6; n++) await say(k, `k${n}`);
    for (let n = 0; n < 4; n++) await say(l, `l${n}`);
    const r = await ask<null>(k.s, 'chat:send', { text: 'moi !', replyTo: mine, mentions: [] });
    expect(r.ok).toBe(true);
    expect(await unread({ code: j.code, room: key, since: mine })).toEqual(counted(UNREAD_CAP, { mentions: 1 }));
    // K's reply mentions J only: L, who wrote nothing quoted, is not mentioned
    expect(await unread({ code: l.code, room: key, since: mine })).toEqual(counted(7));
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
