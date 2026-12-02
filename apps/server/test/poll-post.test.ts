// A poll posted in the chat by any player (openspec: add-poll-app), over the real server: its message in his name, its
// settings and its minimum (by default half of the players online, at most the members), refused when incomplete;
// each player's own view (his answer), in the events and in the chat's history; several open at once; only its author
// ends it, and his answer breaks a tie; not validated under its minimum; 5 a minute at most.
import { spawn, execFileSync, type ChildProcess } from 'node:child_process';
import net from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { io, type Socket } from 'socket.io-client';
import { newCode } from '@slopesque/engines';
import { waitFor } from './helpers.js';
import {
  PROTOCOL_VERSION,
  type Ack,
  type ChatPage,
  type ChatPollView,
  type Intent,
  type MessageView,
  type RoomState,
} from '@slopesque/shared';

const PORT = 23200 + Number(process.env.TEST_PORT_OFFSET ?? 0),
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
const post = (over: Partial<Intent<'poll:post'>> = {}): Intent<'poll:post'> => ({
  kind: 'choices',
  question: 'On mange où ?',
  choices: ['Pizza', 'Sushi'],
  pics: [null, null],
  seconds: 180,
  secret: false,
  min: null,
  ...over,
});
/** The next view of this poll's message a player gets (`message` or `message-updated`) accepted by `f`. */
const pollOf = (s: Socket, id: number | null, f: (cp: ChatPollView, m: MessageView) => boolean = () => true) =>
  waitFor(s, e => {
    if ((e.type !== 'message' && e.type !== 'message-updated') || e.message.kind !== 'poll') return undefined;
    const cp = e.message.data!.chatPoll as ChatPollView;
    return (id === null || e.message.id === id) && f(cp, e.message) ? { cp, m: e.message } : undefined;
  });

describe.skipIf(!up)('a poll posted in the chat', () => {
  const ids: string[] = [];
  let key = '',
    host: Socket,
    a: Socket,
    b: Socket;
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
    key = execFileSync(process.execPath, ['dist/admin.js', 'rooms:create'], { env, encoding: 'utf8' }).match(
      /[A-Z0-9]{4}-[A-Z0-9]{4}/,
    )![0];
    host = await connect();
    a = await connect();
    b = await connect();
    for (const s of [host, a, b]) {
      const j = await ask<RoomState>(s, 'room:join', { key, after: null });
      if (!j.ok) throw new Error(j.error);
      ids.push(j.value.me);
    }
  }, 20_000);
  afterAll(() => {
    for (const s of [host, a, b]) s?.close();
    server?.kill();
  });

  it('any player posts one: in his name, its settings, its minimum by default (3 online: 2)', async () => {
    const seen = pollOf(b, null);
    const r = await ask<{ id: number }>(a, 'poll:post', post({ seconds: 900 }));
    expect(r.ok).toBe(true);
    const { cp, m } = await seen;
    expect(r.ok && m.id === r.value.id).toBe(true);
    expect([m.from, m.text, cp.author, cp.seconds, cp.secret, cp.min, cp.count, cp.mine, cp.closed]).toEqual([
      ids[1],
      'On mange où ?',
      ids[1],
      900,
      false,
      2,
      0,
      null,
      false,
    ]);
    expect(Math.abs(cp.deadline - Date.now() - 900_000)).toBeLessThan(5000);
  });

  it('refused when incomplete or out of its settings', async () => {
    const refused = async (body: unknown) => {
      const r = await ask(host, 'poll:post', body);
      return r.ok ? 'ok' : r.error;
    };
    expect(await refused(post({ question: '   ' }))).toBe('Demande invalide.');
    expect(await refused(post({ choices: ['Pizza', ''] }))).toBe('Il manque la question ou un choix.');
    expect(await refused(post({ choices: ['Pizza'], pics: [null] }))).toBe('Il manque la question ou un choix.');
    expect(await refused({ ...post(), seconds: 200 })).toBe('Demande invalide.');
    expect(await refused({ ...post(), min: 0 })).toBe('Demande invalide.');
    expect(await refused({ ...post(), secret: undefined })).toBe('Demande invalide.');
  });

  it('several open at once; my own answer in my view only; only its author ends it; under its minimum: not validated', async () => {
    const opened = pollOf(b, null, cp => cp.min === 3);
    const r = await ask<{ id: number }>(a, 'poll:post', post({ question: 'Et demain ?', min: 9, secret: true }));
    if (!r.ok) throw new Error(r.error);
    const id = r.value.id;
    expect((await opened).cp.min).toBe(3); // asked 9: at most the room's 3 members
    const mineB = pollOf(b, id, cp => cp.count === 1),
      mineHost = pollOf(host, id, cp => cp.count === 1);
    expect((await ask(b, 'poll:answer', { id, answer: 1 })).ok).toBe(true);
    expect((await mineB).cp).toMatchObject({ mine: 1, answered: [], answers: null }); // secret: not even who
    expect((await mineHost).cp.mine).toBeNull();
    const page = await ask<ChatPage>(b, 'chat:history', { before: id + 1 });
    const kept = page.ok ? page.value.messages.find(m => m.id === id) : undefined;
    expect((kept?.data?.chatPoll as ChatPollView | undefined)?.mine).toBe(1); // the history, as b sees it
    const end = await ask(host, 'poll:end', { id });
    expect(end.ok ? 'ok' : end.error).toBe('Seul son auteur peut terminer ce sondage.'); // not even the room's host
    const closed = pollOf(host, id, cp => cp.closed),
      said = waitFor(host, e => (e.type === 'message' && e.message.kind === 'system' ? e.message : undefined));
    expect((await ask(a, 'poll:end', { id })).ok).toBe(true);
    const { cp } = await closed;
    expect([cp.validated, cp.count, cp.min, cp.mine]).toEqual([false, 1, 3, null]);
    expect(Object.keys(cp.answers!)).toEqual(['r0']); // anonymous
    expect((await said).text).toContain('non validé, il a manqué des votes (1 sur 3)');
  });

  it('answered once, with one of its choices; its author breaks a tie', async () => {
    const r = await ask<{ id: number }>(
      a,
      'poll:post',
      post({ question: 'Pile ou face ?', choices: ['Pile', 'Face'] }),
    );
    if (!r.ok) throw new Error(r.error);
    const id = r.value.id;
    expect((await ask(b, 'poll:answer', { id, answer: 9 })).ok).toBe(false); // not a choice
    expect((await ask(b, 'poll:answer', { id, answer: 0 })).ok).toBe(true);
    expect((await ask(b, 'poll:answer', { id, answer: 1 })).ok).toBe(false); // once
    await ask(a, 'poll:answer', { id, answer: 1 });
    const closed = pollOf(b, id, cp => cp.closed);
    expect((await ask(a, 'poll:end', { id })).ok).toBe(true);
    const { cp } = await closed;
    expect([cp.outcome?.winner, cp.outcome?.hostEdge, cp.validated, cp.mine]).toEqual(['1', true, true, 0]);
    expect(cp.answers).toEqual({ [ids[2]!]: 0, [ids[1]!]: 1 }); // not secret: by name
  });

  it('5 a minute at most', async () => {
    const c = await connect();
    try {
      expect((await ask(c, 'room:join', { key, after: null })).ok).toBe(true);
      for (let i = 0; i < 5; i++) expect((await ask(c, 'poll:post', post({ question: `Sondage ${i}` }))).ok).toBe(true);
      const sixth = await ask(c, 'poll:post', post());
      expect(sixth.ok ? 'ok' : sixth.error).toBe('Doucement : trop de sondages.');
    } finally {
      c.close();
    }
  });
});
