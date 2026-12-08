// @vitest-environment happy-dom
// The room's emoji (useRoomEmojiReady, hooks.ts): ready for a picker opened with no chat mounted: the codes are
// fetched once the room is entered (not before, not twice) and the room's custom emoji handed to the picker.
import { renderHook } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { roomState } from '../testing/room';
import { useRoomEmojiReady } from './hooks';
import { useStore } from './store';

const mocks = vi.hoisted(() => ({ loadCodes: vi.fn(() => Promise.resolve()), setPickerCustom: vi.fn() }));
vi.mock('../lib/emoji', () => ({ loadCodes: mocks.loadCodes }));
vi.mock('../features/pickers/emoji/picker', () => ({
  setPickerCustom: mocks.setPickerCustom,
  setPickerTheme: () => {},
}));

afterEach(() => {
  useStore.setState({ room: null });
  vi.clearAllMocks();
});

test('in the room: the codes loaded once and the custom emoji given to the picker, with no chat mounted', () => {
  const emoji = [
    {
      id: 'e1',
      name: 'chat',
      url: '/media/e1',
      w: 32,
      h: 32,
      bytes: 10,
      animated: false,
      by: 'lea',
      at: 0,
      updatedBy: null,
      updatedAt: null,
    },
  ];
  useStore.setState({ room: roomState({ emoji }) });
  const { rerender } = renderHook(({ on }) => useRoomEmojiReady(on), { initialProps: { on: true } });
  rerender({ on: true });
  expect(mocks.loadCodes).toHaveBeenCalledTimes(1);
  expect(mocks.setPickerCustom).toHaveBeenLastCalledWith([{ name: 'chat', url: '/media/e1', by: 'lea' }]);
});

test('outside a room: no codes fetched', () => {
  renderHook(() => useRoomEmojiReady(false));
  expect(mocks.loadCodes).not.toHaveBeenCalled();
});
