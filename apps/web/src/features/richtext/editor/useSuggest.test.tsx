// @vitest-environment happy-dom
// The editor's suggestions as plain data for the SuggestionList (useSuggest.ts): what Tiptap reports typed (the
// bridge) becomes `shown` — its items, the one chosen, under the caret —; the keys while it is shown: ↑ ↓ choose round,
// Entrée or Tab take the one chosen, Échap closes; nothing shown, the keys are the editor's.
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { expect, test, vi } from 'vitest';
import type { Suggestion } from '../../../lib/emoji';
import { EditorRoomProvider, type EditorRoom } from './room';
import type { SuggestOpen } from './suggest';
import { useSuggest } from './useSuggest';

const PEOPLE: Suggestion[] = [
  { code: 'Hugo', who: { id: 'h', hue: 30, photo: null } },
  { code: 'Zoé', who: { id: 'z', hue: 90, photo: null } },
];
const room: EditorRoom = {
  emoji: [],
  stickers: [],
  online: true,
  mentions: () => PEOPLE,
  upload: () => Promise.resolve({ ok: false, error: 'non' }),
  fail: () => undefined,
};
const wrapper = ({ children }: { children: ReactNode }) => (
  <EditorRoomProvider value={room}>{children}</EditorRoomProvider>
);
const key = (k: string) => new KeyboardEvent('keydown', { key: k });
/** A key given to the bridge: whether it took it. */
function press(bridge: { current: { key: (e: KeyboardEvent) => boolean } }, k: string) {
  let taken = false;
  act(() => {
    taken = bridge.current.key(key(k));
  });
  return taken;
}

test('typed after « @ »: shown under the caret, ↑ ↓ round, Entrée takes the one chosen, Échap closes', () => {
  const { result } = renderHook(() => useSuggest(true), { wrapper });
  expect(result.current.shown).toBeNull();
  expect(press(result.current.bridge, 'ArrowDown')).toBe(false); // nothing shown: the editor's key
  const choose = vi.fn();
  const open: SuggestOpen = { char: '@', query: '', rect: new DOMRect(10, 20, 0, 16), choose };
  act(() => result.current.bridge.current.show(open));
  expect(result.current.shown).toEqual({ items: PEOPLE, index: 0, style: { left: 10, top: 40, width: 320 } });
  press(result.current.bridge, 'ArrowUp');
  expect(result.current.shown?.index).toBe(1);
  press(result.current.bridge, 'ArrowDown');
  expect(result.current.shown?.index).toBe(0);
  press(result.current.bridge, 'ArrowDown');
  expect(press(result.current.bridge, 'Enter')).toBe(true);
  expect(choose).toHaveBeenCalledWith(PEOPLE[1]);
  act(() => result.current.bridge.current.show({ ...open, query: 'h' }));
  expect(result.current.shown?.index).toBe(0); // another query: from the first again
  expect(press(result.current.bridge, 'Escape')).toBe(true);
  expect(result.current.shown).toBeNull();
});
