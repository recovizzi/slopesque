// @vitest-environment happy-dom
// The chat's unread count on the drawer's button (hooks.ts, useUnreadChat; openspec add-unread-badge): counted while
// the chat is hidden, cleared when it is seen, another room's messages never counted, the device's setting obeyed —
// red, blue with a message that mentions me, the mentions alone under « Uniquement les mentions » and, in a game,
// under « Hors jeux ».
import { act, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import type { MessageOf, MessageView } from '@slopesque/shared';
import { useUnreadChat } from './hooks';
import { useStore } from './store';
import type { NotifyMode } from '../lib/unread';
import { roomState } from '../testing/room';

afterEach(() => {
  useStore.setState({ room: null });
  useStore.getState().setDevice({ notify: 'all' });
});

type Said = 'text' | 'system' | 'media';
const msg = (id: number, from: string | null, kind: Said = 'text'): MessageOf<Said> => ({
  id,
  from,
  kind,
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
/** A message of `from` that mentions me (« @Léa … »). */
const mention = (id: number, from: string): MessageView => ({
  ...msg(id, from),
  data: { mentions: [{ id: 'me', at: 0, len: 4 }] },
});
const room = (key: string, messages: MessageView[]) =>
  roomState({
    room: { key, name: key, createdAt: 0 },
    me: 'me',
    chat: { messages, more: false, start: null, after: null },
  });
const say = (...more: MessageView[]) =>
  act(() => {
    const r = useStore.getState().room!;
    useStore.setState({ room: room(r.room.key, [...r.chat.messages, ...more]) });
  });

function Button({ seen, inGame = true }: { seen: boolean; inGame?: boolean }) {
  const badge = useUnreadChat(seen, inGame);
  return (
    <p>
      unread {badge.count} {badge.count ? badge.tone : ''}
    </p>
  );
}

test('closed: the players’ messages since; mine and the system lines not; opened: cleared', () => {
  useStore.setState({ room: room('AAAA', [msg(1, 'mia'), msg(2, 'mia')]) });
  const { rerender } = render(<Button seen={false} />);
  expect(screen.getByText(/^unread 0/)).toBeTruthy(); // what was there when it closed: seen
  say(msg(3, 'mia'), msg(4, null, 'system'), msg(5, 'me'), msg(6, 'mia', 'media'));
  expect(screen.getByText('unread 2 danger')).toBeTruthy();
  rerender(<Button seen />);
  expect(screen.getByText(/^unread 0/)).toBeTruthy();
  say(msg(7, 'mia')); // arrived while seen
  rerender(<Button seen={false} />);
  expect(screen.getByText(/^unread 0/)).toBeTruthy();
  say(msg(8, 'mia'));
  expect(screen.getByText('unread 1 danger')).toBeTruthy();
});

test("another room: its messages don't count", () => {
  useStore.setState({ room: room('AAAA', [msg(10, 'mia')]) });
  render(<Button seen={false} />);
  act(() => useStore.setState({ room: room('BBBB', [msg(40, 'tom'), msg(41, 'tom')]) }));
  expect(screen.getByText(/^unread 0/)).toBeTruthy();
  say(msg(42, 'tom'));
  expect(screen.getByText('unread 1 danger')).toBeTruthy();
});

test.each<[NotifyMode, boolean, string, string]>([
  ['all', true, 'unread 2 danger', 'unread 3 accent'],
  ['all', false, 'unread 2 danger', 'unread 3 accent'],
  ['outside-games', false, 'unread 2 danger', 'unread 3 accent'],
  ['outside-games', true, 'unread 0', 'unread 1 accent'],
  ['mentions', true, 'unread 0', 'unread 1 accent'],
  ['mentions', false, 'unread 0', 'unread 1 accent'],
  ['off', true, 'unread 0', 'unread 0'],
])('the setting « %s », in a game %s: %s, then with a mention: %s', (notify, inGame, plain, mentioned) => {
  useStore.setState({ room: room('AAAA', []) });
  act(() => useStore.getState().setDevice({ notify }));
  render(<Button seen={false} inGame={inGame} />);
  say(msg(1, 'mia'), msg(2, 'mia'));
  expect(screen.getByText(plain.trim())).toBeTruthy();
  say(mention(3, 'mia'));
  expect(screen.getByText(mentioned.trim())).toBeTruthy();
});
