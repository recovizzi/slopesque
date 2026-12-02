// Commands over the real server: /hote refused while the host is here, a vote (accepted when everyone voted), /activity
// by the host, the social credit (never to oneself, said in the chat), the votes left open by a restart cancelled.
import { spawn, execFileSync, type ChildProcess } from 'node:child_process';
import net from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { io, type Socket } from 'socket.io-client';
import { newCode } from '@slopesque/engines';
import { nextEvent } from './helpers.js';
import { PROTOCOL_VERSION, type Ack, type RoomState } from '@slopesque/shared';

const PORT = 23196 + Number(process.env.TEST_PORT_OFFSET ?? 0),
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
let server: ChildProcess | null = null;
const start = async () => {
  server = spawn(process.execPath, ['dist/main.js'], { env, stdio: 'inherit' });
  for (let i = 0; i < 50; i++) {
    try {
      if ((await fetch(`${URL}/api/health`)).ok) return;
    } catch {
      /* starting */
    }
    await new Promise(r => setTimeout(r, 200));
  }
};
const stop = async () => {
  const s = server;
  server = null;
  s?.kill();
  if (s) await new Promise(r => s.once('exit', r));
};
const ask = <T>(s: Socket, ev: string, body: unknown = {}) => s.emitWithAck(ev, body) as Promise<Ack<T>>;
const connect = async (code: string) => {
  const s = io(URL, {
    auth: { code, protocol: PROTOCOL_VERSION, version: '0.1.0' },
    transports: ['websocket'],
    forceNew: true,
    reconnection: false,
  });
  await new Promise(r => s.once('hello', r));
  return s;
};

describe.skipIf(!up)('commands and votes', () => {
  let key = '';
  const codes = [newCode(), newCode(), newCode()];
  const ids: string[] = [];
  let a: Socket, b: Socket, c: Socket;
  beforeAll(async () => {
    await start();
    key = execFileSync(process.execPath, ['dist/admin.js', 'rooms:create'], { env, encoding: 'utf8' }).match(
      /[A-Z0-9]{4}-[A-Z0-9]{4}/,
    )![0];
    [a, b, c] = (await Promise.all(codes.map(connect))) as [Socket, Socket, Socket];
    for (const s of [a, b, c]) {
      const j = await ask<RoomState>(s, 'room:join', { key, after: null });
      if (!j.ok) throw new Error(j.error);
      ids.push(j.value.me);
    }
  }, 20_000);
  afterAll(async () => {
    for (const s of [a, b, c]) s?.close();
    await stop();
  });

  it('/hote while the host is here: refused, to the asker only; the host gives the role', async () => {
    const said = nextEvent(c, 'message');
    expect(await ask(b, 'host:ask')).toEqual({
      ok: false,
      error: "L'hôte est là : tu pourras prendre sa place s'il est absent depuis 5 min.",
    });
    expect(await ask(a, 'host:ask')).toEqual({ ok: true, value: 'already' });
    const host = nextEvent(c, 'host');
    expect((await ask(a, 'host:give', { to: ids[1] })).ok).toBe(true);
    expect((await host).hostId).toBe(ids[1]);
    // the first line the room sees is the role given: /hote wrote nothing
    expect((await said).message).toMatchObject({ kind: 'system', text: expect.stringMatching(/ devient l'hôte\.$/) });
  });

  it('/activity by another player: a vote; accepted when everyone voted', async () => {
    const opened = nextEvent(a, 'message', e => e.message.kind === 'vote');
    expect(await ask(a, 'activity:choose', { choice: { activity: 'chat' } })).toMatchObject({
      ok: false,
      error: 'Déjà en cours : Chat.', // the activity played, in the same format: nothing to vote for
    });
    expect(await ask(a, 'activity:choose', { choice: { activity: 'wheel' } })).toMatchObject({
      ok: true,
      value: 'vote',
    });
    const vote = (await opened).message;
    expect(vote.data).toMatchObject({ vote: { kind: 'activity', yes: [ids[0]], voters: ids } });
    expect(await ask(c, 'activity:choose', { choice: { activity: 'disk', mode: null } })).toMatchObject({
      ok: false,
      error: 'Un vote est déjà en cours dans le chat : attends sa fin.',
    });
    const decided = (d: Record<string, unknown> | null | undefined) =>
      !!(d?.vote as { result?: string } | undefined)?.result;
    const result = nextEvent(c, 'message-updated', e => e.message.id === vote.id && decided(e.message.data));
    await ask(b, 'vote:cast', { id: vote.id, yes: true });
    await ask(c, 'vote:cast', { id: vote.id, yes: false });
    expect((await result).message.data).toMatchObject({ vote: { result: 'yes' } });
  });

  it('/activity: a ready activity applied by the host (all the card games now); an unknown one refused', async () => {
    expect(await ask(b, 'activity:choose', { choice: { activity: 'chat' } })).toMatchObject({
      ok: true,
      value: 'applied',
    });
    expect(
      await ask(b, 'activity:choose', { choice: { activity: 'cards', cardGame: 'coinche', players: null } }),
    ).toMatchObject({
      ok: true,
      value: 'applied',
    });
    expect((await ask(b, 'activity:choose', { choice: { activity: 'cards', cardGame: 'bridge' } })).ok).toBe(false);
    // the game played at other settings: applied; at the same: refused, said with the table's number of players
    expect(
      await ask(b, 'activity:choose', { choice: { activity: 'cards', cardGame: 'coinche', players: 4 } }),
    ).toMatchObject({
      ok: false,
      error: 'Déjà en cours : Coinche.',
    });
    expect(
      await ask(b, 'activity:choose', { choice: { activity: 'cards', cardGame: 'tarot', players: 5 } }),
    ).toMatchObject({
      ok: true,
      value: 'applied',
    });
    expect(
      await ask(b, 'activity:choose', { choice: { activity: 'cards', cardGame: 'tarot', players: null } }),
    ).toMatchObject({
      ok: false,
      error: 'Déjà en cours : Tarot à 5.',
    });
    expect(
      await ask(b, 'activity:choose', { choice: { activity: 'cards', cardGame: 'tarot', players: 4 } }),
    ).toMatchObject({
      ok: true,
      value: 'applied',
    });
    expect(await ask(b, 'activity:choose', { choice: { activity: 'chat' } })).toMatchObject({
      ok: true,
      value: 'applied',
    });
  });

  it('social credit: never to oneself; said in the chat; the credit follows', async () => {
    expect(await ask(a, 'credit:give', { to: ids[0], delta: 10 })).toMatchObject({
      ok: false,
      error: 'Impossible de se donner du crédit soi-même.',
    });
    const said = nextEvent(c, 'message', e => e.message.kind === 'credit'),
      member = nextEvent(c, 'member', e => e.member.id === ids[1]);
    expect((await ask(a, 'credit:give', { to: ids[1], delta: -20 })).ok).toBe(true);
    expect((await said).message.data).toMatchObject({ by: ids[0], to: ids[1], delta: -20, tier: 'mise aux fers' });
    expect((await member).member.credit).toBe(-20);
  });

  it('a vote left open by a restart is cancelled, and said', async () => {
    const opened = nextEvent(b, 'message', e => e.message.kind === 'vote');
    await ask(a, 'activity:choose', { choice: { activity: 'wheel' } });
    const id = (await opened).message.id as number;
    for (const s of [a, b, c]) s.close();
    await stop();
    await start();
    a = await connect(codes[0]!);
    const j = await ask<RoomState>(a, 'room:join', { key, after: null });
    if (!j.ok) throw new Error(j.error);
    expect(j.value.chat.messages.find(m => m.id === id)?.data).toMatchObject({ vote: { result: 'cancelled' } });
    expect(j.value.chat.messages.at(-1)?.text).toBe('Le serveur a redémarré : vote annulé.');
  }, 20_000);
});
