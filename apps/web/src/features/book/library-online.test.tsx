// @vitest-environment happy-dom
// A book online deleted from the home (book-publish « Retirer un livre », F-017, F-149b): the confirmation names the
// books' domain it leaves; its copy is withdrawn first (`book:unpublish`), then the project deleted; a copy that cannot
// be withdrawn keeps the project, the reason said; a copy already offline does not stop the deletion.
import { squareBook } from '@slopesque/book/fixtures';
import { BOOK_ERRORS } from '@slopesque/shared';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useStore } from '../../app/store';
import { account } from '../../testing/room';
import { answerTo, resetNet, sent } from '../../testing/net';
import { resetApps } from '../apps/testing';
import { Library } from './Library';
import { notWithdrawn } from './useLibraryActions';
import { resetLater } from './memory';
import { resetSettings } from './settings';
import { MemoryBooks, type BookStore } from './storage';

vi.mock('../../app/net', () => import('../../testing/net').then(m => m.fakeNet));

const DAY = 86_400_000;
const BOOK_ID = '7d1e2c3b-4a5f-4e6d-8c7b-9a0b1c2d3e4f';
const HOSTING = { origin: 'http://livres.test', lifetimeDays: 30, maxBytes: 60 << 20, bookLimit: 5 };
let n = 0,
  scope = '',
  store: BookStore;

beforeEach(async () => {
  localStorage.clear();
  resetSettings();
  resetLater();
  resetNet();
  scope = `http://s|online-${++n}`;
  resetApps(scope);
  store = MemoryBooks.open(scope);
  useStore.setState({ toasts: [], conn: 'ok', account: account(), books: HOSTING });
  const b = squareBook();
  const at = Math.max(Date.parse(b.book.updatedAt), Date.now() - DAY);
  const publish = {
    bookId: BOOK_ID,
    name: 'pipo-le-nuage',
    lastAt: new Date(at).toISOString(),
    lastBuildHash: 'b'.repeat(64),
    expiresAt: new Date(Date.now() + 20 * DAY).toISOString(),
  };
  await store.create({ ...b, book: { ...b.book, publish } });
});

const title = () => squareBook().book.title;
async function askDelete() {
  render(<Library scope={scope} store={store} />);
  await userEvent.click(await screen.findByRole('button', { name: `Actions : ${title()}` }));
  await userEvent.click(screen.getByRole('menuitem', { name: 'Supprimer…' }));
  const confirm = screen.getByRole('alertdialog', { name: 'Supprimer ce livre ?' });
  expect(confirm.textContent).toContain(
    'Il est en ligne : il sera aussi retiré de livres.test. Les aperçus déjà envoyés dans d’autres applications ' +
      'peuvent y rester. Ses sauvegardes .mph',
  );
  await userEvent.click(within(confirm).getByRole('button', { name: 'Supprimer' }));
}

describe('deleting a book online', () => {
  it('withdraws its copy first, then deletes the project', async () => {
    await askDelete();
    await waitFor(async () => expect(await store.list()).toEqual([]));
    expect(sent).toEqual([{ ev: 'book:unpublish', body: { bookId: BOOK_ID } }]);
  });

  it('keeps the project when its copy cannot be withdrawn, and says why', async () => {
    answerTo('book:unpublish', () => ({ ok: false, error: 'Pas de connexion au serveur.' }));
    await askDelete();
    const said = notWithdrawn(title(), 'livres.test', 'Pas de connexion au serveur.');
    await waitFor(() => expect(useStore.getState().toasts.map(t => t.message)).toContain(said));
    expect((await store.list()).map(b => b.title)).toEqual([title()]);
  });

  it('deletes it when its copy was already offline', async () => {
    answerTo('book:unpublish', () => ({ ok: false, error: BOOK_ERRORS.offline }));
    await askDelete();
    await waitFor(async () => expect(await store.list()).toEqual([]));
  });
});
