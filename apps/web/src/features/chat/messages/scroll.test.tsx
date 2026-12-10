// @vitest-environment happy-dom
// The chat's scrolling (openspec: chat-activity, Défilement et chargement du chat): at the bottom, a line that grows (a
// reaction added to the last message) keeps the list at its bottom, and so does a list shrunk before the scroll event
// of its last move to the bottom; scrolled up, nothing moves and the button back
// down counts the new messages. happy-dom lays nothing out: the list's heights are given, and a line's growth is told
// to the list's ResizeObserver, as a browser would.
import type { MessageView, RoomState } from '@slopesque/shared';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { useStore } from '../../../app/store';
import { ListAlone } from './list.testing';
import { account, member, roomState } from '../../../testing/room';

/** A ResizeObserver that a test fires for one element, as a browser does when it changes size. */
class FakeResizeObserver implements ResizeObserver {
  static all: FakeResizeObserver[] = [];
  watched = new Set<Element>();
  constructor(private readonly cb: ResizeObserverCallback) {
    FakeResizeObserver.all.push(this);
  }
  observe(el: Element) {
    this.watched.add(el);
  }
  unobserve(el: Element) {
    this.watched.delete(el);
  }
  disconnect() {
    this.watched.clear();
  }
  static grew(el: Element) {
    act(() => {
      for (const ro of FakeResizeObserver.all) if (ro.watched.has(el)) ro.cb([], ro);
    });
  }
  static watches = (el: Element) => FakeResizeObserver.all.some(ro => ro.watched.has(el));
}

let id = 0;
const msg = (text: string): MessageView => ({
  id: ++id,
  from: 'hugo',
  kind: 'text',
  text,
  at: Date.now(),
  reply: null,
  reactions: {},
  media: null,
  preview: null,
  data: null,
  scope: null,
  editedAt: null,
});

/** The parts of the room the list reads (the rest of a RoomState is no business of the chat's). */
type ChatRoom = Pick<RoomState, 'room' | 'members' | 'emoji' | 'scope' | 'chat'>;

function seed(messages: MessageView[]) {
  const room: ChatRoom = {
    room: { key: 'ABCD-EFGH', name: 'Salon', createdAt: 0 },
    members: [member({ id: 'lea', name: 'Léa', hue: 30 }), member({ id: 'hugo', name: 'Hugo', hue: 200 })],
    emoji: [],
    scope: '',
    chat: { messages, more: false, start: 'begin', after: null },
  };
  useStore.setState({ account: account({ id: 'lea', name: 'Léa' }), room: roomState(room) });
}

/** The room's messages changed, as the server's events do. */
function messagesAre(change: (list: MessageView[]) => MessageView[]) {
  act(() => {
    const room = useStore.getState().room!;
    useStore.setState({ room: { ...room, chat: { ...room.chat, messages: change(room.chat.messages) } } });
  });
}

/** The list's geometry, laid out by hand: its content's height, its own, and where it is scrolled to. */
function layout(list: HTMLElement, height: number) {
  const box = { height, client: 300, top: 0 };
  Object.defineProperties(list, {
    scrollHeight: { get: () => box.height, configurable: true },
    clientHeight: { get: () => box.client, configurable: true },
    scrollTop: {
      get: () => box.top,
      set: (v: number) => void (box.top = Math.max(0, Math.min(v, box.height - box.client))),
      configurable: true,
    },
  });
  return box;
}

beforeEach(() => {
  FakeResizeObserver.all = [];
  vi.stubGlobal('ResizeObserver', FakeResizeObserver);
});
afterEach(() => {
  vi.unstubAllGlobals();
  useStore.setState({ room: null, account: null });
});

test('at the bottom, the last message grown by a reaction: still at the bottom', () => {
  seed([msg('un'), msg('deux'), msg('trois')]);
  const { container } = render(<ListAlone custom={[]} />);
  const list = container.querySelector<HTMLElement>('ul.chat')!;
  const box = layout(list, 1000);
  box.top = 700; // at the bottom
  const last = () => list.querySelector<HTMLElement>(':scope > [data-msg]:last-child')!;
  expect(FakeResizeObserver.watches(last())).toBe(true);

  const lastId = useStore.getState().room!.chat.messages.at(-1)!.id;
  messagesAre(l => l.map(m => (m.id === lastId ? { ...m, reactions: { '👍': ['lea'] } } : m)));
  expect(last().querySelector('.reaction')).not.toBeNull();
  box.height = 1040; // its reactions' line under it
  FakeResizeObserver.grew(last());
  expect(box.top).toBe(740);
  expect(screen.queryByLabelText('Revenir en bas du chat')).toBeNull();
});

test('scrolled up to read: a line that grows moves nothing, a new message is counted, then followed', async () => {
  seed([msg('un'), msg('deux'), msg('trois')]);
  const { container } = render(<ListAlone custom={[]} />);
  const list = container.querySelector<HTMLElement>('ul.chat')!;
  const box = layout(list, 1000);
  box.top = 400;
  fireEvent.scroll(list);
  const first = list.querySelector<HTMLElement>(':scope > [data-msg]')!;
  box.height = 1040;
  FakeResizeObserver.grew(first);
  expect(box.top).toBe(400);

  messagesAre(l => [...l, msg('quatre')]);
  const button = screen.getByLabelText('Revenir en bas du chat');
  expect(button.textContent).toBe('1');
  expect(box.top).toBe(400);
  await act(async () => {}); // the new line is watched too (a MutationObserver's records)
  const added = list.querySelector<HTMLElement>(':scope > [data-msg]:last-child')!;
  expect(added.textContent).toContain('quatre');
  expect(FakeResizeObserver.watches(added)).toBe(true);

  fireEvent.click(button); // back down: followed again
  box.height = 1100;
  FakeResizeObserver.grew(added);
  expect(box.top).toBe(800);
});

test('kept at the bottom when the list shrinks again before the scroll event of its move there', () => {
  seed([msg('un'), msg('deux'), msg('trois')]);
  const { container } = render(<ListAlone custom={[]} />);
  const list = container.querySelector<HTMLElement>('ul.chat')!;
  const box = layout(list, 1000);
  box.top = 700; // at the bottom
  fireEvent.scroll(list);
  box.client = 262; // a panel above the field: the list shorter, brought to its bottom
  FakeResizeObserver.grew(list);
  expect(box.top).toBe(738);
  box.client = 196; // the panel grown before that move's scroll event: 66 px from the bottom, not the reader's doing
  fireEvent.scroll(list);
  expect(screen.queryByLabelText('Revenir en bas du chat')).toBeNull();
  FakeResizeObserver.grew(list);
  expect(box.top).toBe(804);
});
