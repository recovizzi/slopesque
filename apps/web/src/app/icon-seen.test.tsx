// @vitest-environment happy-dom
// What the extension icon's badge counts from (hooks.ts, useIconSeen; lib/icon-seen.ts; openspec add-unread-badge):
// the panel open, visible and in its room writes the room's last message to chrome.storage.local (`slp-seen`), again
// with each new one; nothing before the room is joined, nor while the tab is hidden.
import { act, cleanup, render } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, expect, test, vi } from 'vitest';
import type { MessageView, RoomState } from '@slopesque/shared';
import { useIconSeen } from './hooks';
import { useStore } from './store';

const set = vi.fn((_items: Record<string, unknown>) => Promise.resolve());
let hidden = false;
beforeAll(() => {
  vi.stubGlobal('chrome', { storage: { local: { set } } });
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
  ({
    room: { key, name: key, createdAt: 0 },
    me: 'me',
    chat: { messages, hasMore: false, start: null, since: null },
  }) as RoomState;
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
