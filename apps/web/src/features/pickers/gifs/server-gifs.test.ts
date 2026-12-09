// @vitest-environment happy-dom
// The GIF window's source and my favourite GIFs (server-gifs.ts): a search's next pages stay with the provider and the
// cursor of the first one; a favourite is added first, taken out when it is there, and at most GIF_FAVORITES_MAX.
import { beforeEach, expect, test, vi } from 'vitest';
import { GIF_FAVORITES_MAX, type GifRef } from '@slopesque/shared';
import { account } from '../../../testing/room';

const request = vi.hoisted(() => vi.fn());
vi.mock('../../../app/net', () => ({ request }));

const { ServerGifs, toggleGifFavorite } = await import('./server-gifs');
const { useStore } = await import('../../../app/store');

const gif = (id: string): GifRef => ({ id, provider: 'klipy', url: `u/${id}`, w: 1, h: 1, title: id, original: null });

beforeEach(() => {
  request.mockReset().mockResolvedValue({ ok: true, value: null });
  useStore.setState({ account: account({ gifFavorites: [] }) });
});

test('the next pages of a search keep the provider and the cursor of the first; a new search starts again', async () => {
  const gifs = new ServerGifs();
  request.mockResolvedValueOnce({ ok: true, value: { items: [gif('a')], next: 3, provider: 'klipy', error: null } });
  const first = await gifs.search('chat', 0);
  expect(first).toMatchObject({ hasNext: true, provider: 'klipy' });
  expect(request).toHaveBeenLastCalledWith('gif:search', { query: 'chat', page: 0, provider: null });
  request.mockResolvedValueOnce({ ok: true, value: { items: [], next: null, provider: 'klipy', error: null } });
  await gifs.search('chat', 1);
  expect(request).toHaveBeenLastCalledWith('gif:search', { query: 'chat', page: 3, provider: 'klipy' });
  request.mockResolvedValueOnce({ ok: true, value: { items: [], next: null, provider: 'giphy', error: null } });
  await gifs.trending(0);
  expect(request).toHaveBeenLastCalledWith('gif:list-trending', { page: 0, provider: null });
  expect(gifs.requests).toBe(3);
});

test('a server that does not answer: nothing, said down', async () => {
  request.mockResolvedValueOnce({ ok: false, error: 'x' });
  expect(await new ServerGifs().trending(0)).toEqual({ items: [], hasNext: false, provider: null, error: 'down' });
});

test('a favourite: added first, taken out when it is there, the most recent kept', () => {
  toggleGifFavorite(gif('a'));
  toggleGifFavorite(gif('b'));
  expect(useStore.getState().account!.gifFavorites.map(g => g.id)).toEqual(['b', 'a']);
  expect(request).toHaveBeenLastCalledWith('gif:set-favorites', {
    favorites: useStore.getState().account!.gifFavorites,
  });
  toggleGifFavorite(gif('a'));
  expect(useStore.getState().account!.gifFavorites.map(g => g.id)).toEqual(['b']);
  useStore.setState({
    account: account({ gifFavorites: Array.from({ length: GIF_FAVORITES_MAX }, (_, i) => gif(`g${i}`)) }),
  });
  toggleGifFavorite(gif('new'));
  const list = useStore.getState().account!.gifFavorites;
  expect([list.length, list[0]!.id]).toEqual([GIF_FAVORITES_MAX, 'new']);
});
