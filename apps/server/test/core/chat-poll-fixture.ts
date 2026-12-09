// The fixture of the chat polls' tests (chat-polls.test.ts, chat-polls-voters.test.ts): a ChatPolls over fake
// providers (the chat's messages, the events, the room's players online and active members), without a database.
import { Test } from '@nestjs/testing';
import { vi } from 'vitest';
import type { ChatPollView, Intent, MessageView, RoomEvent } from '@slopesque/shared';
import { ChatPolls } from '../../src/activities/poll/chat-poll.service.js';
import { PollDrafts } from '../../src/activities/poll/poll-drafts.service.js';
import { chatPollView } from '../../src/activities/poll/poll-view.js';
import { MessageStore } from '../../src/messages/message-store.service.js';
import type { StoredChatPoll } from '../../src/db/schema.js';
import { DB } from '../../src/db/db.module.js';
import { RoomEvents } from '../../src/rooms/room-events.js';
import { RoomMembers } from '../../src/rooms/room-members.service.js';
import { RoomRegistry } from '../../src/rooms/room-registry.js';
import type { RoomRt } from '../../src/rooms/room-rt.js';
import { RoomVoice } from '../../src/rooms/room-voice.service.js';
import { playing, room } from './fixtures.js';
import { ofKind } from '../support/messages.js';

export const post = (over: Partial<Intent<'poll:post'>> = {}): Intent<'poll:post'> => ({
  kind: 'choices',
  question: 'On mange où ?',
  choices: ['Pizza', 'Sushi'],
  pictures: [null, null],
  seconds: 180,
  secret: false,
  min: null,
  ...over,
});

export async function setup(opts: { online?: string[]; members?: number; rows?: unknown[]; active?: string[] } = {}) {
  const rt = playing(room({ hostId: 'h' }));
  const state = { live: true as boolean, online: opts.online ?? ['h', 'a', 'b', 'c', 'd'], active: opts.active };
  let next = 1;
  const stored = new Map<number, StoredChatPoll>();
  /** A poll's message as MessageStore gives it (only its id is read: its view is set per player). */
  const message = (id: number, cp: StoredChatPoll): MessageView => ({
    id,
    from: null,
    kind: 'poll',
    text: '',
    at: 0,
    reply: null,
    reactions: {},
    data: { chatPoll: chatPollView(cp, null) },
    preview: null,
    media: null,
    scope: null,
    editedAt: null,
  });
  const chat = {
    sendPoll: vi.fn(async (_room: string, cp: StoredChatPoll) => {
      const id = next++;
      stored.set(id, structuredClone(cp));
      return { id, message: message(id, cp) };
    }),
    updatePoll: vi.fn(async (id: number, cp: StoredChatPoll): Promise<MessageView | null> => {
      stored.set(id, structuredClone(cp));
      return message(id, cp);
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
          return ofKind((e as { message: MessageView }).message, 'poll').data.chatPoll;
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
      { provide: MessageStore, useValue: chat },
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
          build: async (_rt: RoomRt, v: Intent<'poll:post'>) => ({ ...v, pictures: v.pictures.map(() => null) }),
          keep: async () => {},
        },
      },
    ],
  }).compile();
  return { rt, state, chat, sent, voice, stored, polls: module.get(ChatPolls) };
}
export const last = (sent: { view: (me: string) => ChatPollView }[], me = 'x') => sent[sent.length - 1]!.view(me);
