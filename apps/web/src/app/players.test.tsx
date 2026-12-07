// @vitest-environment happy-dom
// The room's players (players.ts): « Toi » for me, a name or a fallback, one fallback hue; the hook follows the store.
import type { MemberView } from '@slopesque/shared';
import { hueColor } from '@slopesque/engines';
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { DEFAULT_HUE, players, usePlayers } from './players';
import { useStore } from './store';
import { account, roomState } from '../testing/room';

afterEach(() => {
  cleanup();
  useStore.setState({ room: null, account: null });
});

const member = (id: string, name: string, hue: number) => ({ id, name, hue }) as MemberView;
const LEA = member('a', 'Léa', 30),
  TOM = member('b', 'Tom', 200);

test('the fallback hue is the first default one, 222', () => {
  expect(DEFAULT_HUE).toBe(222);
});

test('name: « Toi » for me, the member, else « ? » or the given fallback', () => {
  const p = players([LEA, TOM], { id: 'a', hue: 30 }, 'b');
  expect(p.name('a')).toBe('Toi');
  expect(p.name('b')).toBe('Tom');
  expect(p.name('z')).toBe('?');
  expect(p.name('z', 'Robot 1')).toBe('Robot 1');
  expect(p.name(null)).toBe('?');
  expect(p.isMe('a') && p.isHost('b') && !p.isHost(null) && !p.isMe(undefined)).toBe(true);
  expect(p.members.get('b')).toBe(TOM);
});

test('hue: the member, mine from my account before the room knows me, else the fallback', () => {
  expect(players([LEA], { id: 'a', hue: 10 }, null).hue('a')).toBe(30);
  expect(players([], { id: 'a', hue: 10 }, null).hue('a')).toBe(10);
  expect(players([], { id: 'a', hue: null }, null).hue('a')).toBe(DEFAULT_HUE);
  expect(players([LEA], null, null).hue('z')).toBe(DEFAULT_HUE);
  expect(players([LEA], null, null).color('a')).toBe(hueColor(30));
  expect(players([], null, null).me).toBe('');
});

test('usePlayers: the store, kept while it is the same, computed again when the members change', () => {
  useStore.setState({
    account: account({ id: 'a', name: 'Léa', hue: 30 }),
    room: roomState({ members: [LEA], hostId: 'a' }),
  });
  const { result, rerender } = renderHook(() => usePlayers());
  const first = result.current;
  rerender();
  expect(result.current).toBe(first);
  expect(first.name('a')).toBe('Toi');
  expect(first.name('b')).toBe('?');
  act(() => useStore.setState({ room: roomState({ members: [LEA, TOM], hostId: 'a' }) }));
  expect(result.current).not.toBe(first);
  expect(result.current.name('b')).toBe('Tom');
});
