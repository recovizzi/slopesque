// @vitest-environment happy-dom
// The device's theme (useTheme, hooks.ts): « System » follows the system's light or dark mode live, the emoji picker
// with it; the listener goes with the shell; a fixed theme ignores the system.
import { act, renderHook } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { useTheme } from './hooks';

const picker = vi.hoisted(() => ({ setPickerTheme: vi.fn(), setPickerCustom: vi.fn() }));
vi.mock('../features/pickers/emoji/picker', () => picker);

/** A matchMedia whose answer the test changes, telling its listeners. */
function stubMedia(matches: boolean) {
  const listeners = new Set<() => void>();
  const state = { matches };
  vi.stubGlobal('matchMedia', (media: string) => ({
    media,
    get matches() {
      return state.matches;
    },
    addEventListener: (_: string, f: () => void) => listeners.add(f),
    removeEventListener: (_: string, f: () => void) => listeners.delete(f),
  }));
  return {
    listeners,
    set(m: boolean) {
      state.matches = m;
      for (const f of listeners) f();
    },
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

test('« Système »: the picker follows the system mode as it changes; the listener removed on unmount', () => {
  const media = stubMedia(false);
  const { unmount } = renderHook(() => useTheme('auto'));
  expect(document.documentElement.dataset.theme).toBe('auto');
  expect(picker.setPickerTheme).toHaveBeenLastCalledWith(false);
  act(() => media.set(true));
  expect(picker.setPickerTheme).toHaveBeenLastCalledWith(true);
  act(() => media.set(false));
  expect(picker.setPickerTheme).toHaveBeenLastCalledWith(false);
  unmount();
  expect(media.listeners.size).toBe(0);
});

test('a fixed theme: the system mode changes nothing', () => {
  const media = stubMedia(false);
  renderHook(() => useTheme('dark'));
  expect(picker.setPickerTheme).toHaveBeenLastCalledWith(true);
  picker.setPickerTheme.mockClear();
  act(() => media.set(true));
  expect(picker.setPickerTheme).not.toHaveBeenCalled();
});
