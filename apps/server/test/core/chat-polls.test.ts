// The polls of the chat (openspec: add-poll-app) without a database: the minimum fixed at sending, a poll under its
// minimum closed at its time and marked not validated, its author alone ends it and breaks a tie, each player's own
// view (his answer), a room nobody is in still has its polls closed on time, a failing close is retried, the open
// polls armed again when the server starts. @nestjs/testing, fake timers.
import { Test } from '@nestjs/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ChatPollView, Intent, MessageView, RoomEvent } from '@slopesque/shared';
import { ChatPolls, closedLine } from '../../src/activities/poll/chat-poll.service.js';
import { PollDrafts } from '../../src/activities/poll/poll-drafts.service.js';
import { ChatService } from '../../src/chat/chat.service.js';
import type { StoredChatPoll } from '../../src/chat/message-views.js';
import { DB } from '../../src/db/db.module.js';
import { RoomEvents } from '../../src/rooms/room-events.js';
import { RoomMembers } from '../../src/rooms/room-members.service.js';
import { RoomRegistry } from '../../src/rooms/room-registry.js';
import type { RoomRt } from '../../src/rooms/room-rt.js';
import { RoomVoice } from '../../src/rooms/room-voice.service.js';
import { loggedErrors } from '../cards/fixture.js';
import { playing, room } from './fixtures.js';

beforeEach(() => vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] }));
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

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

async function setup(opts: { online?: string[]; members?: number; rows?: unknown[]; active?: string[] } = {}) {
  const rt = playing(room({ hostId: 'h' }));
  const state = { live: true as boolean, online: opts.online ?? ['h', 'a', 'b', 'c', 'd'], active: opts.active };
  let next = 1;
  const stored = new Map<number, StoredChatPoll>();
  /** A poll's message as ChatService gives it (only its id is read: its view is set per player). */
  const message = (id: number): MessageView => ({
    id,
    from: null,
    kind: 'poll',
    text: '',
    at: 0,
    reply: null,
    reactions: {},
    data: null,
    preview: null,
    media: null,
    scope: null,
    editedAt: null,
  });
  const chat = {
    sendPoll: vi.fn(async (_room: string, cp: StoredChatPoll) => {
      const id = next++;
      stored.set(id, structuredClone(cp));
      return { id, message: message(id) };
    }),
    updatePoll: vi.fn(async (id: number, cp: StoredChatPoll): Promise<MessageView | null> => {
      stored.set(id, structuredClone(cp));
      return message(id);
    }),
    send: vi.fn(async () => ({})),
  };
  const sent: { type: string; view: (me: string) => ChatPollView }[] = [];
  const events = {
    emitEach: vi.fn(async (_rt: RoomRt, f: (me: string) => RoomEvent) => {
      const type = f('x').type;
      sent.push({
        type,
        view: me => {
          const e = f(me);
          return (e as { message: MessageView }).message.data!.chatPoll as ChatPollView;
        },
      });
    }),
  };
  const voice = { say: vi.fn(async () => ({})) };
  const rows = opts.rows ?? [];
  const db = { select: () => ({ from: () => ({ where: async () => rows }) }) };
  const module = await Test.createTestingModule({
    providers: [
      ChatPolls,
      { provide: DB, useValue: db },
      { provide: ChatService, useValue: chat },
      {
        provide: RoomRegistry,
        useValue: {
          get: (id: string) => (state.live && id === rt.room.id ? rt : undefined),
          connected: () => state.online,
        },
      },
      { provide: RoomEvents, useValue: events },
      { provide: RoomVoice, useValue: voice },
      {
        provide: RoomMembers,
        // the active members: the ones asked for, else the players online plus (`members` - online) others
        useValue: {
          active: async () =>
            state.active ?? [
              ...state.online,
              ...Array.from({ length: Math.max(0, (opts.members ?? 6) - state.online.length) }, (_, i) => `m${i}`),
            ],
        },
      },
      {
        provide: PollDrafts,
        useValue: {
          build: async (_rt: RoomRt, v: Intent<'poll:post'>) => ({ ...v, pics: v.pics.map(() => null) }),
          keep: async () => {},
        },
      },
    ],
  }).compile();
  return { rt, state, chat, sent, voice, stored, polls: module.get(ChatPolls) };
}
const last = (sent: { view: (me: string) => ChatPollView }[], me = 'x') => sent[sent.length - 1]!.view(me);

describe('a poll posted in the chat', () => {
  it('its minimum: half of the players online rounded up by default, an asked one at most the members', async () => {
    const { rt, polls, stored } = await setup({ online: ['h', 'a', 'b', 'c', 'd'], members: 6 });
    const { id } = await polls.post(rt, 'a', post());
    expect(stored.get(id)).toMatchObject({ author: 'a', min: 3, seconds: 180, secret: false, closed: false });
    const capped = await polls.post(rt, 'a', post({ min: 40 }));
    expect(stored.get(capped.id)!.min).toBe(6);
    expect(stored.get((await polls.post(rt, 'b', post({ min: 2 }))).id)!.min).toBe(2);
  });

  it('each player gets his own view: his answer, who answered, the count; not what the others answered', async () => {
    const { rt, polls, sent } = await setup();
    const { id } = await polls.post(rt, 'a', post());
    await polls.answer(rt, 'b', id, 1);
    expect(last(sent, 'b')).toMatchObject({ mine: 1, count: 1, answered: ['b'], answers: null, validated: false });
    expect(last(sent, 'c')).toMatchObject({ mine: null, count: 1, answered: ['b'] });
    await expect(polls.answer(rt, 'b', id, 0)).rejects.toThrow('Tu as déjà répondu.');
  });

  it('secret: nobody sees who answered, only how many', async () => {
    const { rt, polls, sent } = await setup();
    const { id } = await polls.post(rt, 'a', post({ secret: true }));
    await polls.answer(rt, 'b', id, 1);
    expect(last(sent, 'c')).toMatchObject({ answered: [], count: 1, mine: null });
    expect(last(sent, 'b').mine).toBe(1);
  });

  it('under its minimum at its time: closed, its results shown, not validated', async () => {
    const { rt, polls, sent, voice } = await setup({ online: ['h', 'a', 'b', 'c', 'd', 'e', 'f', 'g'], members: 8 });
    const { id } = await polls.post(rt, 'a', post());
    await polls.answer(rt, 'b', id, 0);
    await polls.answer(rt, 'c', id, 0);
    await vi.advanceTimersByTimeAsync(180_000);
    const v = last(sent);
    expect([v.closed, v.validated, v.count, v.min]).toEqual([true, false, 2, 4]);
    expect(v.outcome?.winner).toBe('0');
    expect(voice.say).toHaveBeenCalledWith(
      rt,
      'Sondage « On mange où ? » terminé : 2 réponses, non validé, il a manqué des votes (2 sur 4) ; les résultats sont dans le chat.',
      true,
    );
  });

  it('only its author ends it, not the host; the author breaks a tie', async () => {
    const { rt, polls, sent } = await setup({ online: ['h', 'a', 'b', 'c', 'd', 'e'] });
    const { id } = await polls.post(rt, 'a', post());
    await expect(polls.end(rt, 'h', id)).rejects.toThrow('Seul son auteur peut terminer ce sondage.');
    await polls.answer(rt, 'b', id, 0);
    await polls.answer(rt, 'a', id, 1);
    await polls.end(rt, 'a', id);
    const v = last(sent);
    expect([v.closed, v.validated, v.outcome?.winner, v.outcome?.hostEdge]).toEqual([true, false, '1', true]);
    await expect(polls.end(rt, 'a', id)).rejects.toThrow('Ce sondage est déjà fermé.');
  });

  it('closed when every expected voter answered, its author too', async () => {
    const { rt, polls, sent } = await setup({ online: ['a', 'b'], active: ['a', 'b'] });
    const { id } = await polls.post(rt, 'a', post());
    await polls.answer(rt, 'b', id, 0);
    expect(last(sent).closed).toBe(false); // its author may still answer
    await polls.answer(rt, 'a', id, 0);
    expect(last(sent)).toMatchObject({ closed: true, validated: true });
  });

  it('its minimum reached only validates it: it stays open until every expected voter answered', async () => {
    const { rt, polls, sent } = await setup({ online: ['a', 'b', 'c', 'd'], active: ['a', 'b', 'c', 'd'] });
    const { id } = await polls.post(rt, 'a', post()); // min: half of 4
    await polls.answer(rt, 'a', id, 0);
    await polls.answer(rt, 'b', id, 0);
    await polls.answer(rt, 'c', id, 1);
    expect(last(sent)).toMatchObject({ closed: false, validated: true, count: 3, min: 2 });
    await polls.answer(rt, 'd', id, 1);
    expect(last(sent)).toMatchObject({ closed: true, validated: true, count: 4 });
  });

  it('a member absent for more than a week is not expected; one who comes back is', async () => {
    // d was last seen 8 days ago: not among the active ones
    const { rt, polls, sent, state } = await setup({ online: ['a', 'b', 'c'], active: ['a', 'b', 'c'] });
    const { id } = await polls.post(rt, 'a', post());
    await polls.answer(rt, 'a', id, 0);
    await polls.answer(rt, 'b', id, 0);
    state.active = ['a', 'b', 'c', 'd']; // d comes back while the poll is open
    await polls.answer(rt, 'c', id, 0);
    expect(last(sent).closed).toBe(false);
    await polls.answer(rt, 'd', id, 1);
    expect(last(sent)).toMatchObject({ closed: true, count: 4 });
  });

  it('without the member absent for more than a week, the answers of the others close it', async () => {
    const { rt, polls, sent } = await setup({ online: ['a', 'b'], active: ['a', 'b', 'c'], members: 4 });
    const { id } = await polls.post(rt, 'a', post());
    await polls.answer(rt, 'a', id, 0);
    await polls.answer(rt, 'b', id, 0);
    expect(last(sent).closed).toBe(false); // c, seen two days ago, is still expected
    await polls.answer(rt, 'c', id, 0);
    expect(last(sent).closed).toBe(true);
  });

  it('its minimum is capped by the members active within the week, not by all of them', async () => {
    const { rt, polls, stored } = await setup({ online: ['a', 'b'], active: ['a', 'b', 'c', 'd'] });
    expect(stored.get((await polls.post(rt, 'a', post({ min: 6 }))).id)!.min).toBe(4);
  });

  it('secret: nothing about who voted in any view, open or closed, the author included', async () => {
    const { rt, polls, sent } = await setup({ online: ['a', 'b', 'c'], active: ['a', 'b', 'c'] });
    const { id } = await polls.post(rt, 'a', post({ secret: true }));
    await polls.answer(rt, 'a', id, 0);
    await polls.answer(rt, 'b', id, 1);
    for (const me of ['a', 'b', 'c']) expect(last(sent, me).answered).toEqual([]);
    await polls.answer(rt, 'c', id, 1);
    for (const me of ['a', 'b', 'c']) {
      const v = last(sent, me);
      expect(v.closed).toBe(true);
      const text = JSON.stringify({ ...v, mine: null, author: null });
      expect(text).not.toMatch(/"[abc]"/); // no member id (the author, shown as such, aside): the answers are aliases
      expect(v.answered).toEqual([]);
      expect(v.outcome?.ranked.every(r => r.ids.length === 0)).toBe(true);
    }
  });

  it('several polls at once, each its own; never answered from another room', async () => {
    const { rt, polls, stored } = await setup();
    const one = await polls.post(rt, 'a', post()),
      two = await polls.post(rt, 'a', post({ question: 'Et demain ?' }));
    await polls.answer(rt, 'b', two.id, 1);
    expect([Object.keys(stored.get(one.id)!.answers), stored.get(two.id)!.answers]).toEqual([[], { b: 1 }]);
    await expect(polls.answer(playing(), 'b', one.id, 0)).rejects.toThrow('Ce sondage est fermé.');
  });

  it('a room nobody is in still has its poll closed on time, its line only written', async () => {
    const { rt, polls, state, chat, voice, stored } = await setup();
    const { id } = await polls.post(rt, 'a', post());
    state.live = false;
    await vi.advanceTimersByTimeAsync(180_000);
    expect(stored.get(id)!.closed).toBe(true);
    expect(voice.say).not.toHaveBeenCalled();
    expect(chat.send).toHaveBeenCalledWith(rt.room.id, null, expect.stringContaining('terminé'), null, 'system');
  });

  it('a failing close is logged and tried again; a message gone drops the poll', async () => {
    const { rt, polls, chat, stored } = await setup();
    const { id } = await polls.post(rt, 'a', post());
    const errors = loggedErrors();
    chat.updatePoll.mockRejectedValueOnce(new Error('the database is gone'));
    await vi.advanceTimersByTimeAsync(180_000);
    expect(errors.mock.calls.map(c => String(c[0]))).toEqual([
      `the chat poll ${id} close failed: the database is gone`,
    ]);
    expect(stored.get(id)!.closed).toBe(false);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(stored.get(id)!.closed).toBe(true);
    const gone = await polls.post(rt, 'a', post());
    chat.updatePoll.mockResolvedValueOnce(null);
    chat.send.mockClear();
    await polls.end(rt, 'a', gone.id);
    expect(chat.send).not.toHaveBeenCalled();
  });

  it('the open polls armed again when the server starts (an old one: its host its author, a minimum of 1)', async () => {
    const rt0 = playing();
    const old = {
      poll: { kind: 'free', question: 'Avant ?', choices: [], pics: [] },
      round: 3,
      host: 'h',
      secret: false,
      seconds: 300,
      deadline: Date.now() + 1000,
      answers: { b: 'oui' },
      closed: false,
      outcome: null,
    };
    const { polls, chat } = await setup({ rows: [{ id: 41, roomId: rt0.room.id, data: { chatPoll: old } }] });
    await polls.onApplicationBootstrap();
    await vi.advanceTimersByTimeAsync(1000);
    expect(chat.updatePoll).toHaveBeenCalledWith(41, expect.objectContaining({ author: 'h', min: 1, closed: true }));
  });

  it('its closing line', () => {
    const poll = { kind: 'choices' as const, question: 'Q ?', choices: ['A', 'B'], pics: [null, null] };
    const cp = {
      poll,
      author: 'a',
      secret: false,
      seconds: 180,
      deadline: 0,
      min: 1,
      answers: { a: 0 },
      closed: true,
      outcome: null,
    };
    expect(closedLine(cp)).toBe('Sondage « Q ? » terminé : 1 réponse, validé ; les résultats sont dans le chat.');
  });
});
