// @vitest-environment happy-dom
// What a feature reads of the session (session.ts), and the store's named writes: a fallback is the same value at each
// read (a selector building a new one at each call would loop under useSyncExternalStore), and a component reading one
// of them renders when that value changes, not at each event of the room.
import { act, renderHook } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { account, roomState } from '../testing/room';
import { useInRoom, useRoomEmoji, useRoomKey, useRoomStickers, useSavedRooms } from './session';
import { useStore } from './store';

afterEach(() => useStore.setState({ room: null, account: null, note: '' }));

test('outside a room, the same empty list at each read', () => {
  const stickers = renderHook(() => useRoomStickers()),
    emoji = renderHook(() => useRoomEmoji()),
    rooms = renderHook(() => useSavedRooms());
  const [s, e, r] = [stickers.result.current, emoji.result.current, rooms.result.current];
  stickers.rerender();
  emoji.rerender();
  rooms.rerender();
  expect([stickers.result.current, emoji.result.current, rooms.result.current]).toEqual([[], [], []]);
  expect([stickers.result.current, emoji.result.current, rooms.result.current]).toSatisfy(
    ([s2, e2, r2]) => s2 === s && e2 === e && r2 === r,
  );
  expect(renderHook(() => useRoomKey()).result.current).toBeUndefined();
});

test('the key reader does not render at an event of the room that leaves the key as it is', () => {
  useStore.setState({ account: account(), room: roomState() });
  let renders = 0;
  const key = renderHook(() => (renders++, useRoomKey()));
  const inRoom = renderHook(() => useInRoom());
  expect(key.result.current).toBe('ABCD-EFGH');
  const before = renders;
  act(() => void useStore.getState().apply({ sequence: 2, type: 'host', host: 'hugo' }));
  expect(renders).toBe(before);
  expect(inRoom.result.current.host).toBe('hugo');
});

test('the named writes: the account, the note, leaving the room', () => {
  const { setAccount, setNote, leaveRoom } = useStore.getState();
  useStore.setState({ room: roomState(), roomStatus: 'ok' });
  setAccount(account({ name: 'Léa B.' }));
  setNote('Pas de connexion');
  expect([useStore.getState().account?.name, useStore.getState().note]).toEqual(['Léa B.', 'Pas de connexion']);
  leaveRoom();
  expect([useStore.getState().room, useStore.getState().roomStatus]).toEqual([null, 'none']);
});
