// Sondage and Roulette over the real server: answers hidden while open, closed when every candidate answered, secret
// results without names; the wheel drawn by the server, the same for everyone.
import { spawn, execFileSync, type ChildProcess } from 'node:child_process';
import net from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { io, type Socket } from 'socket.io-client';
import { newCode } from '@slopesque/engines';
import { waitFor } from './helpers.js';
import {
  PROTOCOL_VERSION,
  type Ack,
  type ChatPollView,
  type PollView,
  type RoomState,
  type WheelView,
} from '@slopesque/shared';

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
const poll = (s: Socket, f: (v: PollView) => boolean) =>
  waitFor(s, e => (e.type === 'poll' && f(e.poll) ? e.poll : undefined));
const wheel = (s: Socket, f: (v: WheelView) => boolean) =>
  waitFor(s, e => (e.type === 'wheel' && f(e.wheel) ? e.wheel : undefined));

describe.skipIf(!up)('Sondage and Roulette', () => {
  const ids: string[] = [];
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
      ids.push(j.value.me);
    }
    for (const s of [a, b]) await ask(s, 'disk:join');
  }, 20_000);
  afterAll(() => {
    for (const s of [host, a, b]) s?.close();
    server?.kill();
  });

  it('a secret poll: answers hidden while open, results without names', async () => {
    await ask(host, 'poll:settings', { secret: true });
    const open = poll(a, p => p.phase === 'open');
    expect(
      (
        await ask(host, 'poll:publish', {
          kind: 'choices',
          question: 'Où ?',
          choices: ['Japon', 'Islande'],
          pics: [null, null],
        })
      ).ok,
    ).toBe(true);
    expect((await open).poll?.question).toBe('Où ?');
    const seenByB: PollView[] = [];
    b.on('event', e => e.type === 'poll' && seenByB.push(e.poll));
    const seenByA = poll(a, p => p.mine === 0);
    await ask(a, 'poll:answer', { answer: 0 });
    await seenByA;
    const v = await poll(b, () => true); // the next view b gets, after a's answer
    expect([v.mine, v.answers, v.answered]).toEqual([null, null, []]); // not even who answered
    expect(seenByB.every(p => p.answered.length === 0)).toBe(true);
    const done = poll(host, p => p.phase === 'results');
    await ask(b, 'poll:answer', { answer: 0 });
    const r = await done;
    expect(r.outcome?.winner).toBe('0');
    expect(Object.keys(r.answers!).some(k => ids.includes(k))).toBe(false);
    expect(r.outcome?.ranked[0]?.ids).toEqual([]);
  });

  it('the activity changes while a poll is open: it goes on in the chat, answered there, its results shown there', async () => {
    await ask(host, 'poll:settings', { secret: false });
    if ((await ask(host, 'poll:next')).ok === false) {
      /* already blank */
    }
    const chosen = await ask(host, 'activity:choose', { choice: { activity: 'poll' } });
    expect(chosen.ok || chosen.error === 'Déjà en cours : Sondage.').toBe(true); // the Sondage already played
    expect(
      (
        await ask(host, 'poll:publish', {
          kind: 'choices',
          question: 'On mange où ?',
          choices: ['Pizza', 'Sushi'],
          pics: [null, null],
        })
      ).ok,
    ).toBe(true);
    await ask(a, 'poll:answer', { answer: 1 }); // an answer before the change: kept
    const moved = waitFor(b, e => (e.type === 'message' && e.message.kind === 'poll' ? e.message : undefined));
    const blank = poll(b, p => p.phase === 'writing');
    expect((await ask(host, 'activity:choose', { choice: { activity: 'chat' } })).ok).toBe(true);
    const m = await moved,
      cp = m.data!.chatPoll as ChatPollView;
    expect([cp.poll.question, cp.closed, cp.answered, cp.answers, cp.author, cp.min, cp.mine]).toEqual([
      'On mange où ?',
      false,
      [ids[1]],
      null,
      ids[0],
      1,
      null,
    ]); // who answered, not what; its host its author
    expect((await blank).poll).toBeNull(); // the Sondage starts again blank
    expect((await ask(a, 'poll:chat-answer', { id: m.id, answer: 0 })).ok).toBe(false); // once
    expect((await ask(b, 'poll:chat-answer', { id: m.id, answer: 9 })).ok).toBe(false); // not a choice
    expect((await ask(a, 'poll:chat-end', { id: m.id })).ok).toBe(false); // its author only
    expect((await ask(b, 'poll:chat-answer', { id: m.id, answer: 0 })).ok).toBe(true);
    const done = waitFor(host, e => {
      const c =
        e.type === 'message-updated' && e.message.id === m.id
          ? (e.message.data?.chatPoll as ChatPollView | undefined)
          : undefined;
      return c?.closed ? c : undefined;
    });
    expect((await ask(host, 'poll:chat-answer', { id: m.id, answer: 0 })).ok).toBe(true); // every connected member: closed
    const r = await done;
    expect(r.outcome?.ranked.map(x => x.value)).toEqual([2, 1]);
    expect(r.answers).toEqual({ [ids[1]!]: 1, [ids[2]!]: 0, [ids[0]!]: 0 });
    expect([r.validated, r.count]).toEqual([true, 3]);
    expect((await ask(b, 'poll:chat-answer', { id: m.id, answer: 1 })).ok).toBe(false); // closed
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
