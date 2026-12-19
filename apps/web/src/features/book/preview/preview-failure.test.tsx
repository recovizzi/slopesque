// @vitest-environment happy-dom
// « Voir le livre » whose engine does not load (book-app « Voir le livre »): said in the preview's place only, its host
// still there; « Fermer » closes it on the page asked; « Réessayer » asks the engine again. Escape, failed or while the
// engine comes, closes the preview and nothing behind it; closed, the preview leaves the key to what is behind.
import { drawnBook } from '@slopesque/book/fixtures';
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import { useEscape } from '../../../design';
import { expectConsoleError } from '../../../testing/console';
import { BookRenders } from '../render';
import { MemoryBooks } from '../storage';
import { BookPreview } from './BookPreview';
import { PREVIEW_FAILED } from './PreviewBoundary';

const asked = vi.hoisted(() => ({ n: 0, refused: 0 }));
vi.mock('./reader', () => ({
  // the first `refused` asks refused (a chunk that does not load), the next ones on their way
  loadReader: () => (++asked.n <= asked.refused ? Promise.reject(new Error('chunk refused')) : new Promise(() => {})),
  testMode: () => false,
}));

beforeEach(() => {
  asked.n = 0;
  asked.refused = 1;
});

/** The preview over its host (« L’atelier »), opened. */
async function showPreview() {
  const made = drawnBook('square', 8);
  const store = MemoryBooks.open(`test-preview-failure-${Math.random()}`);
  await store.create(made);
  const o = await store.open(made.book.id);
  if (!o.ok) throw new Error('not opened');
  const renders = new BookRenders(store, made.book.id, o.book);
  const onClose = vi.fn();
  const at = (open: boolean) => (
    <div>
      <p>L’atelier</p>
      <BookPreview renders={renders} book={o.book} open={open} page={null} onClose={onClose} onEdit={() => {}} />
    </div>
  );
  let rerender = (_: boolean) => {};
  await act(async () => {
    const r = render(at(true));
    rerender = open => r.rerender(at(open));
  });
  return { renders, onClose, reopen: (open: boolean) => act(async () => rerender(open)) };
}

/** What is behind the preview: a layer that closes on Escape (a drawer) and the shell, which closes the panel on an
 *  Escape nobody handled. */
function behind() {
  const layer = vi.fn();
  renderHook(() => useEscape(layer));
  const panel = vi.fn();
  const shell = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && !e.defaultPrevented) panel();
  };
  window.addEventListener('keydown', shell);
  return { layer, panel, gone: () => window.removeEventListener('keydown', shell) };
}

it('says so in the preview’s place only; « Fermer » closes it, « Réessayer » asks the engine again', async () => {
  expectConsoleError(/chunk refused/);
  const { renders, onClose } = await showPreview();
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

it('Escape in the failed state closes the preview, not what is behind; closed, the key goes behind', async () => {
  const back = behind();
  expectConsoleError(/chunk refused/);
  const { renders, onClose, reopen } = await showPreview();
  expect(await screen.findByText(PREVIEW_FAILED)).toBeTruthy();
  fireEvent.keyDown(document.body, { key: 'Escape' });
  expect(onClose).toHaveBeenCalledTimes(1);
  expect(onClose).toHaveBeenCalledWith(null);
  expect(back.layer).not.toHaveBeenCalled();
  expect(back.panel).not.toHaveBeenCalled();
  await reopen(false);
  fireEvent.keyDown(document.body, { key: 'Escape' });
  expect(onClose).toHaveBeenCalledTimes(1);
  expect(back.layer).toHaveBeenCalledTimes(1);
  back.gone();
  renders.dispose();
});

it('Escape while the book comes (« Le livre arrive… ») closes the preview, not what is behind', async () => {
  asked.refused = 0;
  const back = behind();
  const { renders, onClose } = await showPreview();
  expect(screen.getByText('Le livre arrive…')).toBeTruthy();
  fireEvent.keyDown(document.body, { key: 'Escape' });
  expect(onClose).toHaveBeenCalledTimes(1);
  expect(back.layer).not.toHaveBeenCalled();
  expect(back.panel).not.toHaveBeenCalled();
  back.gone();
  renders.dispose();
});
