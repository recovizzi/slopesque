// @vitest-environment happy-dom
// The chat's unread count on the drawer's button (hooks.ts, useUnreadChat; openspec add-unread-badge): counted while
// the chat is hidden, cleared when it is seen, another room's messages never counted, the device's setting obeyed.
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import type { MessageView, RoomState } from '@slopesque/shared';
import { useUnreadChat } from './hooks';
import { useStore } from './store';
import type { NotifyMode } from '../lib/unread';

afterEach(() => {
  cleanup();
  useStore.setState({ room: null });
  useStore.getState().setDevice({ notify: 'all' });
});

const msg = (id: number, from: string | null, kind: MessageView['kind'] = 'text'): MessageView => ({
  id,
  from,
  kind,
  text: `m${id}`,
  at: id,
  reply: null,
  reactions: {},
});
const room = (key: string, messages: MessageView[]) =>
  ({ room: { key, name: key, createdAt: 0 }, me: 'me', chat: { messages, hasMore: false, start: null } }) as RoomState;
const say = (...more: MessageView[]) =>
  act(() => {
    const r = useStore.getState().room!;
    useStore.setState({ room: room(r.room.key, [...r.chat.messages, ...more]) });
  });

function Button({ seen }: { seen: boolean }) {
  return <p>unread {useUnreadChat(seen)}</p>;
}

test('closed: the players’ messages since; mine and the system lines not; opened: cleared', () => {
  useStore.setState({ room: room('AAAA', [msg(1, 'mia'), msg(2, 'mia')]) });
  const { rerender } = render(<Button seen={false} />);
  expect(screen.getByText('unread 0')).toBeTruthy(); // what was there when it closed: seen
  say(msg(3, 'mia'), msg(4, null, 'system'), msg(5, 'me'), msg(6, 'mia', 'media'));
  expect(screen.getByText('unread 2')).toBeTruthy();
  rerender(<Button seen />);
  expect(screen.getByText('unread 0')).toBeTruthy();
  say(msg(7, 'mia')); // arrived while seen
  rerender(<Button seen={false} />);
  expect(screen.getByText('unread 0')).toBeTruthy();
  say(msg(8, 'mia'));
  expect(screen.getByText('unread 1')).toBeTruthy();
});

test("another room: its messages don't count", () => {
  useStore.setState({ room: room('AAAA', [msg(10, 'mia')]) });
  render(<Button seen={false} />);
  act(() => useStore.setState({ room: room('BBBB', [msg(40, 'tom'), msg(41, 'tom')]) }));
  expect(screen.getByText('unread 0')).toBeTruthy();
  say(msg(42, 'tom'));
  expect(screen.getByText('unread 1')).toBeTruthy();
});

test.each<[NotifyMode, number]>([
  ['all', 2],
  ['mentions', 0],
  ['off', 0],
])('the setting « %s »: %i shown', (notify, shown) => {
  useStore.setState({ room: room('AAAA', []) });
  act(() => useStore.getState().setDevice({ notify }));
  render(<Button seen={false} />);
  say(msg(1, 'mia'), msg(2, 'mia'));
  expect(screen.getByText(`unread ${shown}`)).toBeTruthy();
});
