// @vitest-environment happy-dom
// Listening to a sound of the list (book-app « Un seul son du livre à la fois »): a sound asked just before the tab is
// left — the hook's host unmounts while its bytes are still read — is stopped as soon as it is ready, never played on.
import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { BookAssets } from '../session/assets';
import { useListen } from './useListen';

const player = vi.hoisted(() => ({ stop: vi.fn() }));
vi.mock('../sound', async importOriginal => ({
  ...(await importOriginal<typeof import('../sound')>()),
  listenTo: () =>
    Promise.resolve({
      snapshot: () => ({ started: true, paused: false, audible: true }),
      play: () => undefined,
      pause: () => undefined,
      stop: player.stop,
      onChange: () => () => undefined,
      done: new Promise<void>(() => undefined),
    }),
}));

afterEach(() => {
  cleanup();
  player.stop.mockClear();
});

it('stops a sound asked just before the tab is left, once its bytes are read', async () => {
  let read: (bytes: ArrayBuffer) => void = () => undefined;
  const { result, unmount } = renderHook(() => useListen({} as BookAssets, 'Livre', () => undefined));
  result.current.toggleHeard({
    id: 'a',
    name: 'Forêt',
    volume: 1,
    bytes: () => new Promise<ArrayBuffer>(r => (read = r)),
  });
  unmount();
  read(new ArrayBuffer(8));
  await vi.waitFor(() => expect(player.stop).toHaveBeenCalled());
});
