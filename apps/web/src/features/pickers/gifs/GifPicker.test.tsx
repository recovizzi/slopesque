// @vitest-environment happy-dom
// The GIF window keeps the GIF taken in « Récents » itself, whichever host asked (the chat, a poll, a document of the
// Texte riche), then hands it over and closes.
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';
import { useStore } from '../../../app/store';
import { GifPicker } from './GifPicker';
import type { Gif, GifSource } from './model';

const gif = (id: string): Gif => ({
  id,
  provider: 'KLIPY',
  url: `https://gifs.test/${id}.gif`,
  original: null,
  w: 200,
  h: 100,
  title: id,
});
const source: GifSource = {
  trending: () => Promise.resolve({ items: [gif('g1'), gif('g2')], hasNext: false, provider: null }),
  search: () => Promise.resolve({ items: [], hasNext: false, provider: null }),
};

test('a GIF taken goes first in the recent ones, is handed over, and the window closes', async () => {
  useStore.setState({ device: { ...useStore.getState().device, gifRecent: [gif('g2')] } });
  const onPick = vi.fn(),
    onClose = vi.fn();
  render(<GifPicker anchor={document.body} source={source} onPick={onPick} onClose={onClose} />);
  await userEvent.click(await screen.findByRole('tab', { name: /Tendances/ }));
  await waitFor(() => expect(screen.getByTitle('Envoyer g1')).toBeTruthy());
  await userEvent.click(screen.getByTitle('Envoyer g1'));
  expect(onPick).toHaveBeenCalledWith(gif('g1'));
  expect(onClose).toHaveBeenCalled();
  expect(useStore.getState().device.gifRecent.map(g => g.id)).toEqual(['g1', 'g2']);
});
