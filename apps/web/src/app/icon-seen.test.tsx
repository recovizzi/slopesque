// @vitest-environment happy-dom
// What the extension icon's badge counts from (hooks.ts, useIconSeen; lib/icon-seen.ts; openspec add-unread-badge):
// the panel open, visible and in its room writes the room's last message to chrome.storage.local (`slp-seen`), again
// with each new one; nothing before the room is joined, nor while the tab is hidden, nor while the panel is hidden,
// kept alive by its sound (keep-panel-alive).
import { act, cleanup, render } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, expect, test, vi } from 'vitest';
import type { MessageView } from '@slopesque/shared';
import { followPanel } from '../lib/panel-shown';
import { useIconSeen } from './hooks';
import { useStore } from './store';
import { roomState } from '../testing/room';

const set = vi.fn((_items: Record<string, unknown>) => Promise.resolve());
let hidden = false;
type Listener = (m: unknown, sender: { id: string; tab: { id: number } }) => void;
let panelSays: Listener = () => undefined;
beforeAll(() => {
  vi.stubGlobal('chrome', {
    storage: { local: { set } },
    runtime: {
      id: 'ext',
      onMessage: { addListener: (f: Listener) => (panelSays = f), removeListener: () => undefined },
    },
  });
  history.replaceState(null, '', '/app/index.html?embed&panel=p1');
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
});
afterAll(() => vi.unstubAllGlobals());
afterEach(() => {
  cleanup();
  set.mockClear();
  hidden = false;
  useStore.setState({ room: null, conn: 'idle', roomStatus: 'none' });
});

const msg = (id: number): MessageView => ({
  id,
  from: 'mia',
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
const room = (key: string, messages: MessageView[]) =>
  roomState({
    room: { key, name: key, createdAt: 0 },
    me: 'me',
    chat: { messages, hasMore: false, start: null, since: null },
  });
const written = () => set.mock.calls.map(([items]) => items['slp-seen']);

function Panel() {
  useIconSeen();
  return null;
}

test('the room joined: its last message written as seen, and each new one', () => {
  useStore.setState({ room: room('SEEN-AAAA', [msg(3), msg(5)]), conn: 'connecting', roomStatus: 'loading' });
  render(<Panel />);
  expect(written()).toEqual([]); // not joined yet: the device's cached chat may be old
  act(() => useStore.setState({ conn: 'ok', roomStatus: 'ok' }));
  expect(written()).toEqual([{ room: 'SEEN-AAAA', id: 5 }]);
  act(() => useStore.setState({ room: room('SEEN-AAAA', [msg(3), msg(5), msg(8)]) }));
  expect(written()).toEqual([
    { room: 'SEEN-AAAA', id: 5 },
    { room: 'SEEN-AAAA', id: 8 },
  ]);
});

test('the tab hidden (the panel stays connected 30 s): nothing written until it is visible again', () => {
  useStore.setState({ room: room('SEEN-BBBB', [msg(10)]), conn: 'ok', roomStatus: 'ok' });
  render(<Panel />);
  expect(written()).toEqual([{ room: 'SEEN-BBBB', id: 10 }]);
  act(() => {
    hidden = true;
    document.dispatchEvent(new Event('visibilitychange'));
  });
  act(() => useStore.setState({ room: room('SEEN-BBBB', [msg(10), msg(12)]) }));
  expect(written()).toHaveLength(1);
  act(() => {
    hidden = false;
    document.dispatchEvent(new Event('visibilitychange'));
  });
  expect(written()).toEqual([
    { room: 'SEEN-BBBB', id: 10 },
    { room: 'SEEN-BBBB', id: 12 },
  ]);
});

test('the panel hidden, kept alive by its sound (as closed): nothing written until it is shown again', () => {
  const stop = followPanel();
  const kept = (on: boolean) =>
    act(() => panelSays({ type: 'slp-panel', panel: 'p1', kept: on }, { id: 'ext', tab: { id: 3 } }));
  useStore.setState({ room: room('SEEN-CCCC', [msg(20)]), conn: 'ok', roomStatus: 'ok' });
  render(<Panel />);
  kept(true);
  act(() => useStore.setState({ room: room('SEEN-CCCC', [msg(20), msg(21)]) }));
  expect(written()).toEqual([{ room: 'SEEN-CCCC', id: 20 }]);
  kept(false);
  expect(written()).toEqual([
    { room: 'SEEN-CCCC', id: 20 },
    { room: 'SEEN-CCCC', id: 21 },
  ]);
  stop();
});
