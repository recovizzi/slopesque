// @vitest-environment happy-dom
// The home's actions without the home: a book online whose copy cannot be withdrawn is kept, the reason said; a book
// closed is backed up on its own only when it changed since its last backup and the automatic backup is on.
import { squareBook } from '@slopesque/book/fixtures';
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useStore } from '../../app/store';
import type { ListedBook } from './home/useBookList';
import { MemoryBooks, type BookStore } from './storage';
import { notWithdrawn, useLibraryActions, type LibraryContext } from './useLibraryActions';

const mocks = vi.hoisted(() => ({
  withdraw: vi.fn<(bookId: string) => Promise<string | null>>(),
  autoBackup: vi.fn<(store: unknown, id: string) => Promise<boolean>>(),
}));
vi.mock('./publish', () => ({ withdrawBook: mocks.withdraw }));
vi.mock('./backup', () => ({ autoBackup: mocks.autoBackup, saveAll: vi.fn(), saveProject: vi.fn() }));

let store: BookStore,
  n = 0;

beforeEach(() => {
  mocks.withdraw.mockReset();
  mocks.autoBackup.mockReset().mockResolvedValue(true);
  store = MemoryBooks.open(`http://s|actions-${++n}`);
  useStore.setState({ toasts: [] });
});

async function actions(over: Partial<LibraryContext> = {}) {
  const b = squareBook();
  const meta = await store.create(b);
  const book: ListedBook = { ...meta, url: null };
  const c: LibraryContext = {
    store,
    list: { books: [book], refresh: vi.fn() },
    autoBackup: true,
    domain: 'livres.test',
    link: { current: null },
    open: vi.fn(),
    ask: vi.fn(),
    done: vi.fn(),
    ...over,
  };
  const { result } = renderHook(() => useLibraryActions(c));
  return { b, book, c, result };
}

describe('the home’s actions', () => {
  it('keeps a book online whose copy is not withdrawn, and says why', async () => {
    mocks.withdraw.mockResolvedValue('Pas de connexion au serveur.');
    const { b, c, result } = await actions();
    await act(() => result.current.remove(b.book.id, b.book.title, 'online-id'));
    expect(mocks.withdraw).toHaveBeenCalledWith('online-id');
    expect(c.done).toHaveBeenCalled();
    expect((await store.list()).map(m => m.id)).toEqual([b.book.id]);
    expect(useStore.getState().toasts.map(t => t.message)).toEqual([
      notWithdrawn(b.book.title, 'livres.test', 'Pas de connexion au serveur.'),
    ]);
  });

  it('deletes a book whose copy was withdrawn', async () => {
    mocks.withdraw.mockResolvedValue(null);
    const { b, result } = await actions();
    await act(() => result.current.remove(b.book.id, b.book.title, 'online-id'));
    await waitFor(async () => expect(await store.list()).toEqual([]));
  });

  it('backs a closed book up only when it changed since its last backup', async () => {
    const { b, book, c, result } = await actions();
    act(() => result.current.close(b.book.id));
    expect(c.open).toHaveBeenCalledWith(null);
    await waitFor(() => expect(mocks.autoBackup).toHaveBeenCalledWith(store, b.book.id));

    mocks.autoBackup.mockClear();
    store = MemoryBooks.open(`http://s|actions-${++n}`);
    const kept = await actions({ list: { books: [{ ...book, backupAt: book.updatedAt }], refresh: vi.fn() } });
    act(() => kept.result.current.close(b.book.id));
    expect(mocks.autoBackup).not.toHaveBeenCalled();
    expect(kept.c.list.refresh).toHaveBeenCalled();
  });

  it('never backs up on its own when the automatic backup is off', async () => {
    const { b, result } = await actions({ autoBackup: false });
    act(() => result.current.close(b.book.id));
    expect(mocks.autoBackup).not.toHaveBeenCalled();
  });
});
