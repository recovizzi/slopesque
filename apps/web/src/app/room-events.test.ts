// The room's state under each event of the protocol (room-events.ts), the function alone: the room given is never
// changed, the rest of it is the same objects.
import { describe, expect, test } from 'vitest';
import type { BookCardView, MessageBase, MessageView, Quote, RoomEvent } from '@slopesque/shared';
import { member, roomState } from '../testing/room';
import { applyRoomEvent, prependChatPage } from './room-events';

const msg = (id: number, over: Partial<MessageBase> = {}): MessageView => ({
  id,
  from: 'lea',
  kind: 'text',
  text: `m${id}`,
  at: id,
  reply: null,
  reactions: {},
  media: null,
  preview: null,
  data: null,
  scope: null,
  editedAt: null,
  ...over,
});
const quote = (id: number, text: string): Quote => ({
  id,
  from: 'lea',
  text,
  kind: 'text',
  gone: false,
  expired: false,
  removed: false,
  mentions: [],
});
const chat = (...messages: MessageView[]) => ({ messages, more: false, start: null, after: null });
const ids = (list: readonly MessageView[]) => list.map(m => m.id);

describe('the chat', () => {
  test('a message is added once (the same id again: nothing)', () => {
    const room = roomState({ chat: chat(msg(1)) });
    const added = applyRoomEvent(room, { type: 'message-added', message: msg(2) });
    expect(ids(added.chat.messages)).toEqual([1, 2]);
    expect(applyRoomEvent(added, { type: 'message-added', message: msg(2, { text: 'autre' }) }).chat.messages).toBe(
      added.chat.messages,
    );
    expect(ids(room.chat.messages)).toEqual([1]);
  });
  test('a message is removed, its reactions replaced, the message updated in its place', () => {
    const room = roomState({ chat: chat(msg(1), msg(2), msg(3)) });
    expect(ids(applyRoomEvent(room, { type: 'message-removed', id: 2 }).chat.messages)).toEqual([1, 3]);
    const reacted = applyRoomEvent(room, { type: 'reactions', id: 2, reactions: { '👍': ['hugo'] } });
    expect(reacted.chat.messages[1]!.reactions).toEqual({ '👍': ['hugo'] });
    expect(reacted.chat.messages[0]).toBe(room.chat.messages[0]);
    const updated = applyRoomEvent(room, { type: 'message-updated', message: msg(3, { text: 'neuf' }) });
    expect(updated.chat.messages[2]!.text).toBe('neuf');
  });
  test("a message updated without its preview (its book's address gone) loses it, its reactions with the rest", () => {
    const preview = {
      kind: 'card' as const,
      url: 'https://books.example/pipo/',
      site: 'Ma Petite Histoire',
      title: 'Pipo',
      text: null,
      image: null,
      videoId: null,
    };
    const room = roomState({ chat: chat(msg(1, { preview, reactions: { '👍': ['hugo'] } }), msg(2)) });
    const bare = msg(1, { reactions: { '👍': ['hugo'] } });
    const next = applyRoomEvent(room, { type: 'message-updated', message: bare });
    expect(next.chat.messages[0]!.preview).toBeNull();
    expect(next.chat.messages[0]!.reactions).toEqual({ '👍': ['hugo'] });
    expect(next.chat.messages[1]).toBe(room.chat.messages[1]);
  });
  test("a book's card updated (extended, offline): the card replaced in its place, its reactions kept", () => {
    const card: BookCardView = {
      url: 'https://books.example/pipo/',
      title: 'Pipo',
      author: 'Léa',
      pageCount: 24,
      cover: 'https://books.example/pipo/cover.webp?v=1',
      until: 10,
      offline: false,
    };
    const book = (b: BookCardView): MessageView => ({ ...msg(1, { text: 'Pipo' }), kind: 'book', data: { book: b } });
    const room = roomState({ chat: chat({ ...book(card), reactions: { '👍': ['hugo'] } }, msg(2)) });
    const gone = { ...book({ ...card, offline: true, cover: null }), reactions: { '👍': ['hugo'] } };
    const next = applyRoomEvent(room, { type: 'message-updated', message: gone });
    expect(next.chat.messages[0]).toBe(gone);
    expect(next.chat.messages[0]!.kind === 'book' && next.chat.messages[0]!.data.book.offline).toBe(true);
    expect(next.chat.messages[1]).toBe(room.chat.messages[1]);
  });
  test('a message edited: in its place, its new quote over each reply to it', () => {
    const reply = msg(2, { reply: quote(1, 'avant') });
    const room = roomState({ chat: chat(msg(1), reply, msg(3)) });
    const edited = msg(1, { text: 'après', editedAt: 5 });
    const next = applyRoomEvent(room, { type: 'message-edited', message: edited, quote: quote(1, 'après') });
    expect(next.chat.messages[0]).toBe(edited);
    expect(next.chat.messages[1]!.reply).toEqual(quote(1, 'après'));
    expect(next.chat.messages[2]).toBe(room.chat.messages[2]);
  });
});

describe('the room', () => {
  test('a member is added, then replaced in its place', () => {
    const room = roomState({ members: [member({ id: 'lea' })] });
    const added = applyRoomEvent(room, { type: 'member', member: member({ id: 'hugo' }) });
    expect(added.members.map(m => m.id)).toEqual(['lea', 'hugo']);
    const renamed = applyRoomEvent(added, { type: 'member', member: member({ id: 'lea', name: 'Léa B.' }) });
    expect(renamed.members.map(m => m.name)).toEqual(['Léa B.', 'hugo']);
  });
  test('the host, the stickers, the emoji, the activity (with its scope), the three activities’ states', () => {
    const room = roomState();
    expect(applyRoomEvent(room, { type: 'host', host: 'hugo' }).host).toBe('hugo');
    expect(applyRoomEvent(room, { type: 'stickers', stickers: [] }).stickers).toEqual([]);
    expect(applyRoomEvent(room, { type: 'emoji', emoji: [] }).emoji).toEqual([]);
    const act = applyRoomEvent(room, { type: 'activity', activity: { activity: 'wheel' }, scope: 'wheel:1' });
    expect([act.activity, act.scope]).toEqual([{ activity: 'wheel' }, 'wheel:1']);
    expect(applyRoomEvent(room, { type: 'disk', disk: room.disk }).disk).toBe(room.disk);
    expect(applyRoomEvent(room, { type: 'wheel', wheel: room.wheel }).wheel).toBe(room.wheel);
    expect(applyRoomEvent(room, { type: 'cards', cards: room.cards }).cards).toBe(room.cards);
  });
  test('an activity’s view: replaced whole under its key, the rest of the room kept', () => {
    const room = roomState(),
      cards = { ...room.cards, playerCount: 7 },
      next = applyRoomEvent(room, { type: 'cards', cards });
    expect(next.cards).toBe(cards);
    expect([next.disk, next.wheel, next.chat]).toEqual([room.disk, room.wheel, room.chat]);
  });
  test('the sequence number is not touched here', () => {
    const room = roomState({ sequence: 4 });
    const e: RoomEvent = { type: 'host', host: null };
    expect(applyRoomEvent(room, e).sequence).toBe(4);
  });
});

test('an older page goes before the messages, the ones already there left out', () => {
  const room = roomState({ chat: { ...chat(msg(3), msg(4)), more: true, start: 'purged', after: 7 } });
  const next = prependChatPage(room, {
    messages: [msg(1), msg(2), msg(3)],
    more: false,
    start: 'begin',
    after: null,
  });
  expect(ids(next.chat.messages)).toEqual([1, 2, 3, 4]);
  expect([next.chat.more, next.chat.start, next.chat.after]).toEqual([false, 'begin', null]);
});
