// @vitest-environment happy-dom
// Entering a room (room-session.ts join): its full state or why not, the chat it already had merged in and only what
// follows asked for, a pending room no longer marked once it exists, an answer for a room no longer asked for left
// alone; and the chat kept on the device a second after it changed.
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { MessageView } from '@slopesque/shared';
import { account, roomState } from '../testing/room';

const request = vi.hoisted(() => vi.fn());
const saveChat = vi.hoisted(() => vi.fn());
vi.mock('./request', () => ({ request }));
vi.mock('../lib/chat-cache', async original => ({
  ...(await original<typeof import('../lib/chat-cache')>()),
  saveChat,
}));

const { join, keepChatOnDevice } = await import('./room-session');
const { useStore } = await import('./store');

const msg = (id: number): MessageView => ({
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
});
const chat = (...messages: MessageView[]) => ({ messages, hasMore: false, start: null, since: null });
const KEY = 'ABCD-EFGH';

beforeEach(() => {
  request.mockReset();
  saveChat.mockReset();
  localStorage.clear();
  useStore.setState({ room: null, roomStatus: 'none', account: account(), conn: 'ok' });
  useStore.getState().setDevice({ roomKey: '' });
});
afterEach(() => vi.useRealTimers());

test('entered: the room, ok, the device on its key; only what follows the chat already held is asked for', async () => {
  useStore.setState({ room: roomState({ chat: chat(msg(1), msg(2)) }) });
  request.mockResolvedValue({ ok: true, value: roomState({ chat: { ...chat(msg(3)), since: 2 } }) });
  await join(KEY, true);
  expect(request).toHaveBeenCalledWith('room:join', { key: KEY, after: 2 });
  const { room, roomStatus, device } = useStore.getState();
  expect([roomStatus, device.roomKey]).toEqual(['ok', KEY]);
  expect(room!.chat.messages.map(m => m.id)).toEqual([1, 2, 3]);
});

test('not again: the room is dropped and « loading » while the server answers', async () => {
  useStore.setState({ room: roomState(), roomStatus: 'ok' });
  let answer: (v: unknown) => void = () => {};
  request.mockReturnValue(new Promise(r => (answer = r)));
  const entering = join(KEY);
  expect([useStore.getState().room, useStore.getState().roomStatus]).toEqual([null, 'loading']);
  answer({ ok: true, value: roomState() });
  await entering;
  expect(useStore.getState().roomStatus).toBe('ok');
});

test('refused: unknown, pending (the account says so), or offline for any other reason', async () => {
  useStore.setState({
    account: account({
      rooms: [
        { key: KEY, name: 'A', pending: true },
        { key: 'JKMN-PQRS', name: 'B', pending: false },
      ],
    }),
  });
  request.mockResolvedValue({ ok: false, error: 'unknown' });
  await join(KEY);
  expect(useStore.getState().roomStatus).toBe('pending');
  await join('JKMN-PQRS');
  expect(useStore.getState().roomStatus).toBe('unknown');
  request.mockResolvedValue({ ok: false, error: 'Le serveur ne répond pas.' });
  await join('JKMN-PQRS');
  expect([useStore.getState().room, useStore.getState().roomStatus]).toEqual([null, 'offline']);
});

test('an answer for a room no longer asked for is left alone', async () => {
  let answer: (v: unknown) => void = () => {};
  request.mockReturnValue(new Promise(r => (answer = r)));
  const first = join(KEY);
  useStore.getState().setDevice({ roomKey: 'JKMN-PQRS' }); // another room asked since
  answer({ ok: true, value: roomState() });
  await first;
  expect(useStore.getState().room).toBeNull();
});

test('a room that exists since: no longer pending in my list, and saved', async () => {
  useStore.setState({ account: account({ rooms: [{ key: KEY, name: 'A', pending: true }] }) });
  request.mockResolvedValue({ ok: true, value: roomState() });
  await join(KEY);
  expect(useStore.getState().account!.rooms).toEqual([{ key: KEY, name: 'A', pending: false }]);
  expect(request).toHaveBeenLastCalledWith('account:set-rooms', { rooms: [{ key: KEY, name: 'A', pending: false }] });
});

test('the chat is kept on the device a second after it changed, once', () => {
  vi.useFakeTimers();
  const stop = keepChatOnDevice();
  useStore.setState({ room: roomState({ chat: chat(msg(1)) }) });
  useStore.setState({ room: { ...useStore.getState().room!, chat: chat(msg(1), msg(2)) } });
  vi.advanceTimersByTime(999);
  expect(saveChat).not.toHaveBeenCalled();
  vi.advanceTimersByTime(2);
  expect(saveChat).toHaveBeenCalledTimes(1);
  expect(saveChat.mock.calls[0]![3].messages.map((m: MessageView) => m.id)).toEqual([1, 2]);
  stop();
  useStore.setState({ room: { ...useStore.getState().room!, chat: chat(msg(3)) } });
  vi.advanceTimersByTime(2000);
  expect(saveChat).toHaveBeenCalledTimes(1);
});
