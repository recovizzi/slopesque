// A poll posted in the chat by any player (openspec: add-poll-app), over the real server: its message in his name, its
// settings and its minimum (by default half of the players online, at most the members), refused when incomplete;
// each player's own view (his answer), in the events and in the chat's history; several open at once; only its author
// ends it, and his answer breaks a tie; an answer fits its poll; not validated under its minimum; 5 a minute at most.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Socket } from 'socket.io-client';
import { type ChatPage, type ChatPollView, type Intent, type MessageView, type RoomState } from '@slopesque/shared';
import { ask, dbUp, startServer, waitFor, type Server } from './support/server.js';
import { ofKind } from './support/messages.js';

let srv: Server;
const connect = async () => (await srv.player()).s;
const post = (over: Partial<Intent<'poll:post'>> = {}): Intent<'poll:post'> => ({
  kind: 'choices',
  question: 'On mange où ?',
  choices: ['Pizza', 'Sushi'],
  pictures: [null, null],
  seconds: 180,
  secret: false,
  min: null,
  ...over,
});
/** The next view of this poll's message a player gets (`message` or `message-updated`) accepted by `f`. */
const pollOf = (s: Socket, id: number | null, f: (cp: ChatPollView, m: MessageView) => boolean = () => true) =>
  waitFor(
    s,
    e => {
      if ((e.type !== 'message-added' && e.type !== 'message-updated') || e.message.kind !== 'poll') return undefined;
      const cp = e.message.data.chatPoll;
      return (id === null || e.message.id === id) && f(cp, e.message) ? { cp, m: e.message } : undefined;
    },
    'poll message',
  );

describe.skipIf(!dbUp)('a poll posted in the chat', () => {
  const ids: string[] = [];
  let key = '',
    host: Socket,
    a: Socket,
    b: Socket;
  beforeAll(async () => {
    srv = await startServer();
    key = await srv.room();
    host = await connect();
    a = await connect();
    b = await connect();
    for (const s of [host, a, b]) {
      const j = await ask<RoomState>(s, 'room:join', { key, after: null });
      if (!j.ok) throw new Error(j.error);
      ids.push(j.value.me);
    }
  });
  afterAll(() => srv?.stop());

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
    expect(await refused(post({ choices: ['Pizza'], pictures: [null] }))).toBe('Il manque la question ou un choix.');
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
    const page = await ask<ChatPage>(b, 'chat:list', { before: id + 1 });
    const kept = page.ok ? page.value.messages.find(m => m.id === id) : undefined;
    expect(ofKind(kept, 'poll').data.chatPoll.mine).toBe(1); // the history, as b sees it
    const end = await ask(host, 'poll:end', { id });
    expect(end.ok ? 'ok' : end.error).toBe('Seul son auteur peut terminer ce sondage.'); // not even the room's host
    const closed = pollOf(host, id, cp => cp.closed),
      said = waitFor(
        host,
        e => (e.type === 'message-added' && e.message.kind === 'system' ? e.message : undefined),
        'system message',
      );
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
    expect([cp.outcome?.winner, cp.outcome?.authorEdge, cp.validated, cp.mine]).toEqual(['1', true, true, 0]);
    expect(cp.answers).toEqual({ [ids[2]!]: 0, [ids[1]!]: 1 }); // not secret: by name
  });

  it("answered with a point of its gradient's shape only, a free answer with a text", async () => {
    const shape = await ask<{ id: number }>(
      b,
      'poll:post',
      post({ kind: 'gradient', question: 'Plutôt ?', choices: ['Mer', 'Montagne', 'Ville'], pictures: [] }),
    );
    if (!shape.ok) throw new Error(shape.error);
    const out = await ask(host, 'poll:answer', { id: shape.value.id, answer: [0.9, -0.9] }); // in its box, out of it
    expect(out.ok ? 'ok' : out.error).toBe('Réponse invalide.');
    expect((await ask(host, 'poll:answer', { id: shape.value.id, answer: [-0.4, 0.3] })).ok).toBe(true);
    const free = await ask<{ id: number }>(b, 'poll:post', post({ kind: 'free', choices: [], pictures: [] }));
    if (!free.ok) throw new Error(free.error);
    expect((await ask(host, 'poll:answer', { id: free.value.id, answer: 0 })).ok).toBe(false); // not a text
    expect((await ask(host, 'poll:answer', { id: free.value.id, answer: '  Crêpes ' })).ok).toBe(true);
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
