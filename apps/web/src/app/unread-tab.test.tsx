// @vitest-environment happy-dom
// The chat's unread count on the left drawer's Chat tab (openspec add-unread-badge, « Chat vu »): the drawer open on
// another tab counts on its Chat tab, not on the header's button; choosing Chat clears it; closed, the button counts;
// the Chat activity counts nowhere; the device's setting rules both places. Red, blue once a message mentions me, on
// the header's button as on the Chat tab, read « …, dont une mention ». Wired as App.tsx does.
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, expect, test } from 'vitest';
import type { MessageOf, MessageView, RoomState } from '@slopesque/shared';
import { Header } from './Header';
import { useUnreadChat } from './hooks';
import { LeftDrawer, type LeftTab } from './LeftDrawer';
import { useStore } from './store';
import { chatSeen, unreadPlaces } from '../lib/unread';
import { account, roomState } from '../testing/room';

afterEach(() => {
  useStore.setState({ room: null, account: null });
  useStore.getState().setDevice({ notify: 'all' });
});

const msg = (id: number, from: string): MessageOf<'text'> => ({
  id,
  from,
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
/** A message of `from` that mentions me (« @Léa … »). */
const mention = (id: number, from: string): MessageView => ({
  ...msg(id, from),
  data: { mentions: [{ id: 'me', at: 0, len: 4 }] },
});
const enter = (activity: RoomState['activity']['activity'], messages: MessageView[] = []) => {
  const room = roomState({
    room: { key: 'AAAA', name: 'AAAA', createdAt: 0 },
    me: 'me',
    host: 'me',
    members: [],
    activity: { activity } as RoomState['activity'],
    chat: { messages, more: false, start: null, after: null },
  });
  act(() => useStore.setState({ account: account({ id: 'me', name: 'Léa', hue: 30 }), room: room }));
};
const say = (...more: MessageView[]) =>
  act(() => {
    const r = useStore.getState().room!;
    useStore.setState({ room: { ...r, chat: { ...r.chat, messages: [...r.chat.messages, ...more] } } });
  });

/** The drawer and the header's count, as App.tsx wires them (`blocked`: the Chat tab's chat itself is not drawn). */
function Panel({ open, first = 'ranking' }: { open: boolean; first?: LeftTab }) {
  const [tab, setTab] = useState<LeftTab>(first);
  const act = useStore(s => s.room?.activity.activity ?? 'chat');
  const unread = unreadPlaces(useUnreadChat(chatSeen(act === 'chat', open, tab), act !== 'chat'), open);
  return (
    <>
      <Header first={false} embed={false} unread={unread.button} onPlayers={() => {}} onProfile={() => {}} />
      <p>button {unread.button.count}</p>
      <LeftDrawer tab={tab} onTab={setTab} open={open} onClose={() => {}} blocked unread={unread.tab} />
    </>
  );
}
const counters = () => [...document.querySelectorAll('.tab .counter')].map(c => c.textContent);

test('open on Joueurs: the Chat tab counts, not the button; choosing Chat clears it', async () => {
  enter('wheel', [msg(1, 'mia')]);
  render(<Panel open />);
  say(msg(2, 'mia'), msg(3, 'mia'));
  expect(screen.getByRole('tab', { name: 'Chat, 2 nouveaux messages' }).querySelector('.counter')?.textContent).toBe(
    '2',
  );
  expect(screen.getByText('button 0')).toBeTruthy();
  await userEvent.click(screen.getByRole('tab', { name: /^Chat/ }));
  expect(counters()).toEqual([]);
  expect(screen.getByRole('tab', { name: 'Chat' }).getAttribute('aria-selected')).toBe('true');
  await userEvent.click(screen.getByRole('tab', { name: 'Joueurs' })); // what was read stays read
  expect(counters()).toEqual([]);
  say(msg(4, 'mia'));
  expect(counters()).toEqual(['1']);
});

test('closed: the button counts, the Chat tab does not', () => {
  enter('disk');
  render(<Panel open={false} first="chat" />);
  say(msg(1, 'mia'), msg(2, 'mia'), msg(3, 'mia'));
  expect(screen.getByText('button 3')).toBeTruthy();
  expect(counters()).toEqual([]);
});

test('the Chat activity: no count anywhere, the drawer open on Joueurs or closed', () => {
  enter('chat');
  const { rerender } = render(<Panel open />);
  say(msg(1, 'mia'), msg(2, 'mia'));
  expect(screen.getByText('button 0')).toBeTruthy();
  expect(counters()).toEqual([]);
  rerender(<Panel open={false} />);
  say(msg(3, 'mia'));
  expect(screen.getByText('button 0')).toBeTruthy();
});

test('« Désactivées » and « Uniquement les mentions » without a mention: nothing on the Chat tab either', () => {
  enter('wheel');
  render(<Panel open />);
  for (const notify of ['off', 'mentions'] as const) {
    act(() => useStore.getState().setDevice({ notify }));
    say(msg(notify === 'off' ? 1 : 2, 'mia'));
    expect(counters()).toEqual([]);
  }
  act(() => useStore.getState().setDevice({ notify: 'all' }));
  expect(counters()).toEqual(['2']);
});

/** The counter on the header's button, and on the Chat tab: its text and its tone (`danger` red, `accent` blue). */
const pill = (sel: string) => {
  const c = document.querySelector(sel);
  return c
    ? [c.textContent, c.classList.contains('accent') ? 'blue' : c.classList.contains('danger') ? 'red' : '?']
    : null;
};
const BUTTON = '.bar .icon-btn .counter',
  TAB = '.tab .counter';

test('the header’s button: red for plain messages, blue once one mentions me', () => {
  enter('wheel');
  render(<Panel open={false} first="chat" />);
  say(msg(1, 'mia'));
  expect(pill(BUTTON)).toEqual(['1', 'red']);
  expect(screen.getByRole('button', { name: 'Joueurs, 1 nouveau message' })).toBeTruthy();
  say(mention(2, 'mia'));
  expect(pill(BUTTON)).toEqual(['2', 'blue']);
  expect(screen.getByRole('button', { name: 'Joueurs, 2 nouveaux messages, dont une mention' })).toBeTruthy();
});

test('the Chat tab: red for plain messages, blue once one mentions me', () => {
  enter('disk');
  render(<Panel open />);
  say(msg(1, 'mia'));
  expect(pill(TAB)).toEqual(['1', 'red']);
  say(mention(2, 'mia'));
  expect(pill(TAB)).toEqual(['2', 'blue']);
  expect(screen.getByRole('tab', { name: 'Chat, 2 nouveaux messages, dont une mention' })).toBeTruthy();
  expect(pill(BUTTON)).toBeNull();
});

test('« Uniquement les mentions » and « Hors jeux » in a game: only the mentions, blue', () => {
  enter('wheel');
  render(<Panel open={false} first="chat" />);
  act(() => useStore.getState().setDevice({ notify: 'mentions' }));
  say(msg(1, 'mia'));
  expect(pill(BUTTON)).toBeNull();
  say(mention(2, 'mia'));
  expect(pill(BUTTON)).toEqual(['1', 'blue']);
  expect(screen.getByRole('button', { name: 'Joueurs, 1 nouvelle mention' })).toBeTruthy();
  act(() => useStore.getState().setDevice({ notify: 'outside-games' })); // the same in a game
  say(msg(3, 'mia'), mention(4, 'mia'));
  expect(pill(BUTTON)).toEqual(['2', 'blue']);
  expect(screen.getByRole('button', { name: 'Joueurs, 2 nouvelles mentions' })).toBeTruthy();
  act(() => useStore.getState().setDevice({ notify: 'all' })); // all of them, blue
  expect(pill(BUTTON)).toEqual(['4', 'blue']);
});
