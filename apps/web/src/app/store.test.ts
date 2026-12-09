// The store's errors (store.ts): an error of an action outside the chat becomes a Toast (fail), the chat's note stays
// apart; a Toast closed is dropped. A message edited (openspec: add-message-edit) replaces it in its place, and the
// quote over its replies.
import { afterEach, expect, test } from 'vitest';
import { unreadTally, type MessageView, type Quote } from '@slopesque/shared';
import { useStore } from './store';
import { roomState } from '../testing/room';

afterEach(() => useStore.setState({ toasts: [], note: '', room: null }));

test('fail: one danger Toast per error, in order, none for an empty one; the note untouched', () => {
  const { fail } = useStore.getState();
  fail("Seul l'hôte peut changer ce réglage.");
  fail('');
  fail('Nom déjà pris.');
  const { toasts, note } = useStore.getState();
  expect(toasts.map(t => [t.message, t.tone])).toEqual([
    ["Seul l'hôte peut changer ce réglage.", 'danger'],
    ['Nom déjà pris.', 'danger'],
  ]);
  expect(new Set(toasts.map(t => t.id)).size).toBe(2);
  expect(note).toBe('');
});

test('dropToast: only that one goes', () => {
  const { fail } = useStore.getState();
  fail('A');
  fail('B');
  const [a] = useStore.getState().toasts;
  useStore.getState().dropToast(a!.id);
  expect(useStore.getState().toasts.map(t => t.message)).toEqual(['B']);
});

test('fail: the same error again is one Toast, a new one (its time starts anew), last', () => {
  const { fail } = useStore.getState();
  fail("Ce n'est pas ton tour.");
  fail('Nom déjà pris.');
  const first = useStore.getState().toasts[0]!.id;
  fail("Ce n'est pas ton tour.");
  const { toasts } = useStore.getState();
  expect(toasts.map(t => t.message)).toEqual(['Nom déjà pris.', "Ce n'est pas ton tour."]);
  expect(toasts[1]!.id).not.toBe(first);
});

test('message-edited: the message in its place (same id), the new quote over each reply to it, the rest untouched', () => {
  const msg = (id: number, text: string, reply: Quote | null = null): MessageView => ({
    id,
    from: 'lea',
    kind: 'text',
    text,
    at: id,
    reply,
    reactions: {},
    media: null,
    preview: null,
    data: null,
    scope: null,
    editedAt: null,
  });
  const quote = (text: string): Quote => ({
    id: 1,
    from: 'lea',
    text,
    kind: 'text',
    gone: false,
    expired: false,
    removed: false,
    mentions: [],
  });
  const other = msg(4, 'autre', { ...quote('ailleurs'), id: 9 });
  const room = {
    sequence: 1,
    chat: {
      messages: [msg(1, 'on jou ?'), msg(2, 'oui', quote('on jou ?')), msg(3, 'x'), other],
      more: false,
      start: null,
      after: null,
    },
  };
  useStore.setState({ room: roomState(room) });
  const edited = { ...msg(1, 'on joue ?'), editedAt: 5 };
  expect(
    useStore.getState().apply({ sequence: 2, type: 'message-edited', message: edited, quote: quote('on joue ?') }),
  ).toBe('ok');
  const list = useStore.getState().room!.chat.messages;
  expect(list.map(m => m.id)).toEqual([1, 2, 3, 4]);
  expect(list[0]).toEqual(edited);
  expect(list[1]!.reply).toEqual(quote('on joue ?'));
  expect(list[2]).toBe(room.chat.messages[2]);
  expect(list[3]).toBe(other);
});

/** What a plain message and an empty quote carry besides their own fields. */
const EMPTY = { reply: null, reactions: {}, media: null, preview: null, data: null, scope: null, editedAt: null };
const QUOTE = { text: '', gone: false, expired: false, removed: false, mentions: [] };

test('message-edited: the unread tally drawn from the list follows the edit (a mention added, then removed)', () => {
  const m: MessageView = { ...EMPTY, id: 7, from: 'lea', kind: 'text', text: 'on joue ?', at: 1 };
  useStore.setState({
    room: roomState({ sequence: 1, chat: { messages: [m], more: false, start: null, after: null } }),
  });
  const tally = () => unreadTally(useStore.getState().room!.chat.messages, 'hugo', 0);
  expect(tally()).toEqual({ count: 1, mentionCount: 0 });
  const quote: Quote = { ...QUOTE, id: 7, from: 'lea', kind: 'text' };
  const mentioned = { ...m, text: 'on joue @Hugo ?', data: { mentions: [{ id: 'hugo', at: 8, len: 5 }] }, editedAt: 2 };
  useStore.getState().apply({ sequence: 2, type: 'message-edited', message: mentioned, quote });
  expect(tally()).toEqual({ count: 1, mentionCount: 1 }); // the same message: counted once, now a mention
  useStore.getState().apply({ sequence: 3, type: 'message-edited', message: { ...m, editedAt: 3 }, quote });
  expect(tally()).toEqual({ count: 1, mentionCount: 0 });
});

test('message-edited: a picture taken off with no text left (« Image retirée ») no longer counts as unread', () => {
  const pic = {
    kind: 'image' as const,
    src: 'x',
    full: null,
    animated: false,
    frameCount: 1,
    w: 1,
    h: 1,
    gif: null,
    removed: false,
  };
  const m: MessageView = { ...EMPTY, id: 8, from: 'lea', kind: 'media', text: '', at: 1, media: pic };
  useStore.setState({
    room: roomState({ sequence: 1, chat: { messages: [m], more: false, start: null, after: null } }),
  });
  const tally = () => unreadTally(useStore.getState().room!.chat.messages, 'hugo', 0);
  expect(tally()).toEqual({ count: 1, mentionCount: 0 });
  const quote: Quote = { ...QUOTE, id: 8, from: 'lea', kind: 'image', removed: true };
  const removed = { ...m, kind: 'removed' as const, media: { ...pic, src: null, removed: true }, editedAt: 2 };
  useStore.getState().apply({ sequence: 2, type: 'message-edited', message: removed, quote });
  expect(tally()).toEqual({ count: 0, mentionCount: 0 });
  expect(useStore.getState().room!.chat.messages).toEqual([removed]);
});
