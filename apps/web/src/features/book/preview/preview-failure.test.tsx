// @vitest-environment happy-dom
// « Voir le livre » whose engine does not load (book-app « Voir le livre »): said in the preview's place only, its host
// still there; « Fermer » closes it on the page asked; « Réessayer » asks the engine again.
import { drawnBook } from '@slopesque/book/fixtures';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { expectConsoleError } from '../../../testing/console';
import { BookRenders } from '../render';
import { MemoryBooks } from '../storage';
import { BookPreview } from './BookPreview';
import { PREVIEW_FAILED } from './PreviewBoundary';

const asked = vi.hoisted(() => ({ n: 0 }));
vi.mock('./reader', () => ({
  // the first ask refused (a chunk that does not load), the next one on its way
  loadReader: () => (++asked.n === 1 ? Promise.reject(new Error('chunk refused')) : new Promise(() => {})),
  testMode: () => false,
}));

it('says so in the preview’s place only; « Fermer » closes it, « Réessayer » asks the engine again', async () => {
  const made = drawnBook('square', 8);
  const store = MemoryBooks.open('test-preview-failure');
  await store.create(made);
  const o = await store.open(made.book.id);
  if (!o.ok) throw new Error('not opened');
  const renders = new BookRenders(store, made.book.id, o.book);
  const onClose = vi.fn();
  expectConsoleError(/chunk refused/);
  await act(async () => {
    render(
      <div>
        <p>L’atelier</p>
        <BookPreview renders={renders} book={o.book} open page={null} onClose={onClose} onEdit={() => {}} />
      </div>,
    );
  });
  expect(await screen.findByText(PREVIEW_FAILED)).toBeTruthy();
  expect(screen.getByText('L’atelier')).toBeTruthy();
  await userEvent.click(screen.getByRole('button', { name: 'Fermer' }));
  expect(onClose).toHaveBeenCalledWith(null);
  const retry = screen.getByRole('button', { name: 'Réessayer' });
  await act(async () => retry.click());
  expect(asked.n).toBe(2);
  expect(screen.queryByText(PREVIEW_FAILED)).toBeNull();
  expect(screen.getByText('Le livre arrive…')).toBeTruthy();
  renders.dispose();
});
