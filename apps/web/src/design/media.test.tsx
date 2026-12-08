// @vitest-environment happy-dom
// useMedia: whether a media query matches, followed as it changes (the panel at its narrowest, reduced motion), and
// false without matchMedia.
import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { useMedia } from '.';

function Width() {
  return <p>{useMedia('(max-width: 480px)') ? 'étroit' : 'large'}</p>;
}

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

afterEach(() => void vi.unstubAllGlobals());

describe('useMedia', () => {
  test('the answer, followed as it changes; the listener gone with the piece', () => {
    const media = stubMedia(false);
    const { unmount } = render(<Width />);
    expect(screen.getByText('large')).toBeTruthy();
    act(() => media.set(true));
    expect(screen.getByText('étroit')).toBeTruthy();
    unmount();
    expect(media.listeners.size).toBe(0);
  });
  test('false without matchMedia', () => {
    vi.stubGlobal('matchMedia', undefined);
    render(<Width />);
    expect(screen.getByText('large')).toBeTruthy();
  });
});
