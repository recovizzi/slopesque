// @vitest-environment happy-dom
// The home's pieces alone: the search (`/` and Ctrl+F, without accents), a filter and its chip, nothing found, the
// backup reminder and « Plus tard », the line about the device and its weight, the sentence of the memory only; the
// new book's pages (even, 4 at least, the note above 48) and its cover's preview.
import { DAY_MS, type ProjectMeta } from '@slopesque/book';
import { act, fireEvent, render, renderHook, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { MEMORY_ONLY, MemoryBooks } from '../storage';
import { Home, LIST_FAILED, type HomeProps } from './Home';
import { marginsHelp, MANY_PAGES_NOTE, NewBook } from './NewBook';
import { useBookList, type ListedBook } from './useBookList';

const iso = (ms: number) => new Date(ms).toISOString();
function book(o: Partial<ProjectMeta> & { id: string; title: string }): ListedBook {
  const now = Date.now();
  return {
    author: 'Léa',
    shape: 'square',
    updatedAt: iso(now - 3600_000),
    createdAt: iso(now - 2 * DAY_MS),
    currentPageName: 'Page 3',
    pageCount: 14,
    bytes: 2 * 1024 * 1024,
    backupAt: null,
    thumb: null,
    publish: { state: 'draft', bookId: null, name: null, url: null, at: null, expiresAt: null, buildHash: null },
    url: null,
    ...o,
  };
}
const BOOKS = [
  book({ id: 'a', title: 'Élève modèle' }),
  book({ id: 'b', title: 'Pipo le petit nuage', shape: 'portrait', updatedAt: iso(Date.now() - 2 * DAY_MS) }),
  book({
    id: 'c',
    title: 'Le loup',
    createdAt: iso(Date.now() - 40 * DAY_MS),
    updatedAt: iso(Date.now() - 35 * DAY_MS),
  }),
];

function home(o: Partial<HomeProps> = {}) {
  const p: HomeProps = {
    books: BOOKS,
    loaded: true,
    bytes: BOOKS.reduce((n, b) => n + b.bytes, 0),
    kind: 'opfs',
    autoBackup: false,
    later: false,
    onLater: vi.fn(),
    onNew: vi.fn(),
    onImport: vi.fn(),
    onSettings: vi.fn(),
    onAction: vi.fn(),
    layout: { width: 'normal', low: false },
    ...o,
  };
  render(<Home {...p} />);
  return p;
}
/** The cards' titles, in their order (each card's « Actions : <title> » button). */
const titles = () =>
  screen
    .getAllByRole('button', { name: /^Actions : / })
    .map(b => b.getAttribute('aria-label')?.slice('Actions : '.length));

describe('the home', () => {
  it('lists the books last edited first, with their lines, and says where they are', () => {
    home();
    expect(titles()).toEqual(['Élève modèle', 'Pipo le petit nuage', 'Le loup']);
    const card = screen.getByRole('button', { name: 'Actions : Pipo le petit nuage' }).closest('li');
    if (!card) throw new Error('no card');
    expect(card.textContent).toContain('Portrait · 12 p. · Page 3');
    expect(card.textContent).toContain('Modifié il y a 2 j');
    expect(screen.getByText(/Dans ce navigateur/).textContent).toBe(
      'Dans ce navigateur · 3 livres · 6 Mo · sauvegardes à la main',
    );
  });

  it('searches without accents, and `/` or Ctrl+F puts the cursor there', async () => {
    home();
    const search = screen.getByRole('searchbox', { name: 'Rechercher' });
    await userEvent.keyboard('/');
    expect(document.activeElement).toBe(search);
    search.blur();
    fireEvent.keyDown(document.body, { key: 'f', ctrlKey: true });
    expect(document.activeElement).toBe(search);
    await userEvent.type(search, 'eleve');
    expect(titles()).toEqual(['Élève modèle']);
    await userEvent.clear(search);
    await userEvent.type(search, 'personne');
    expect(screen.getByText('Aucun livre ne correspond.')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Effacer les filtres' }));
    expect(titles()).toHaveLength(3);
  });

  it('shows an active filter as a chip that its ✕ removes', async () => {
    home();
    await userEvent.click(screen.getByRole('button', { name: 'Filtres' }));
    const menu = screen.getByRole('menu', { name: 'Filtres' });
    await userEvent.click(within(menu).getByRole('menuitemradio', { name: 'Portrait' }));
    expect(titles()).toEqual(['Pipo le petit nuage']);
    await userEvent.keyboard('{Escape}');
    const chips = screen.getByRole('list', { name: 'Filtres actifs' });
    expect(chips.textContent).toContain('Portrait');
    await userEvent.click(within(chips).getByRole('button', { name: 'Retirer le filtre Portrait' }));
    expect(screen.queryByRole('list', { name: 'Filtres actifs' })).toBeNull();
    expect(titles()).toHaveLength(3);
  });

  it('reminds the backup of a book left 30 days without one, until « Plus tard »', async () => {
    const p = home();
    const note = screen.getByText(/« Le loup » n’a pas de sauvegarde depuis 40 jours/);
    expect(screen.getByText('Pas de sauvegarde depuis 40 j')).toBeTruthy();
    await userEvent.click(within(note).getByRole('button', { name: 'Sauvegarder (.mph)' }));
    expect(p.onAction).toHaveBeenCalledWith('c', 'save');
    await userEvent.click(within(note).getByRole('button', { name: 'Plus tard' }));
    expect(p.onLater).toHaveBeenCalled();
  });

  it('hands every dropped file to the import, a wrong one too (refused there with its message)', () => {
    const p = home();
    const zone = screen.getByRole('list', { name: 'Livres' });
    for (const name of ['pipo.mph', 'photo.png']) {
      const file = new File(['x'], name);
      fireEvent.drop(zone, { dataTransfer: { files: [file], types: ['Files'] } });
      expect(p.onImport).toHaveBeenLastCalledWith(file);
    }
  });

  it('says a list that does not read, with « Réessayer », never as an empty home', async () => {
    const p = home({ books: [], bytes: 0, failed: true, onRetry: vi.fn() });
    const alert = screen.getByRole('alert');
    expect(alert.textContent).toContain(LIST_FAILED);
    expect(screen.queryByRole('button', { name: 'Créer mon premier livre' })).toBeNull();
    await userEvent.click(within(alert).getByRole('button', { name: 'Réessayer' }));
    expect(p.onRetry).toHaveBeenCalled();
  });

  it('says the books are kept in memory only, and the empty home invites to begin', () => {
    home({ kind: 'memory', books: [], bytes: 0 });
    expect(screen.getByText(MEMORY_ONLY)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Créer mon premier livre' })).toBeTruthy();
    expect(screen.getByText(/En mémoire seulement/).textContent).toContain('0 livre · 0 Ko');
  });
});

describe('the new book', () => {
  it('the files’ name follows the title until changed, and again once emptied', async () => {
    const onCreate = vi.fn();
    render(<NewBook author="Léa" onCreate={onCreate} onCancel={() => {}} />);
    const title = screen.getByRole('textbox', { name: /^Titre/ });
    const files = screen.getByRole('textbox', { name: /^Nom des fichiers/ });
    await userEvent.type(title, 'Pipo');
    await userEvent.clear(files);
    await userEvent.type(files, 'Mon Livre');
    await userEvent.tab();
    expect(files).toHaveProperty('value', 'mon-livre');
    await userEvent.clear(files);
    await userEvent.tab();
    expect(files).toHaveProperty('value', 'pipo');
    await userEvent.type(title, ' le nuage');
    expect(files).toHaveProperty('value', 'pipo-le-nuage');
    await userEvent.click(screen.getByRole('button', { name: 'Créer' }));
    expect(onCreate.mock.calls[0]?.[0].book.slug).toBe('pipo-le-nuage');
  });
  it('creates by « Créer » or Enter in the title (the window’s buttons, kept in view by Modal)', async () => {
    const onCreate = vi.fn();
    render(<NewBook author="Léa" onCreate={onCreate} onCancel={() => {}} />);
    expect(screen.getByRole('button', { name: 'Créer' })).toHaveProperty('type', 'submit');
    await userEvent.type(screen.getByRole('textbox', { name: /^Titre/ }), 'Pipo{Enter}');
    expect(onCreate).toHaveBeenCalledTimes(1);
  });
  it('keeps the interior pages even and 4 at least, with no maximum, and notes a big book', async () => {
    const onCreate = vi.fn();
    render(<NewBook author="Léa" onCreate={onCreate} onCancel={() => {}} />);
    const pages = screen.getByRole('spinbutton', { name: 'Pages intérieures' });
    expect(pages).toHaveProperty('value', '12');
    for (const [typed, kept] of [
      ['3', '4'],
      ['13', '14'],
      ['200', '200'],
    ]) {
      await userEvent.clear(pages);
      await userEvent.type(pages, `${typed}{Enter}`);
      expect(pages).toHaveProperty('value', kept);
    }
    expect(screen.getByText(MANY_PAGES_NOTE)).toBeTruthy();
    expect(screen.getByText(marginsHelp('screen'))).toBeTruthy();
    await userEvent.type(screen.getByRole('textbox', { name: /^Titre/ }), 'Pipo');
    expect(screen.getByRole('textbox', { name: /^Nom des fichiers/ })).toHaveProperty('value', 'pipo');
    await userEvent.click(screen.getByRole('button', { name: /^Paysage/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Impression' }));
    expect(screen.getByText(marginsHelp('print'))).toBeTruthy();
    expect(screen.getByText('Paysage · 25,4 × 20,3 cm · 200 pages + couverture')).toBeTruthy();
    // the cover at its format's ratio, its safe zone drawn in % of its sides: 10 mm of 254 × 203
    const sheet = screen.getByText('Pipo', { selector: 'b' }).parentElement;
    expect(sheet?.style.aspectRatio).toBe('254 / 203');
    expect(sheet?.style.getPropertyValue('--mph-safe-x')).toMatch(/^3\.93/);
    expect(sheet?.style.getPropertyValue('--mph-safe-y')).toMatch(/^4\.92/);
    await userEvent.click(screen.getByRole('button', { name: 'Créer' }));
    const made = onCreate.mock.calls[0]?.[0];
    expect(made.book).toMatchObject({ title: 'Pipo', author: 'Léa', slug: 'pipo', language: 'fr' });
    expect(made.book.format).toMatchObject({ shape: 'landscape', marginProfile: 'print' });
    expect(made.pages).toHaveLength(202);
  });
});

describe('the list of the books', () => {
  it('says that it does not read, then reads again on « Réessayer »', async () => {
    const store = MemoryBooks.open('http://s|list-fails');
    const list = vi.spyOn(store, 'list').mockRejectedValueOnce(new Error('broken'));
    const { result } = renderHook(() => useBookList(store));
    await waitFor(() => expect(result.current.loaded).toBe(true));
    expect(result.current.failed).toBe(true);
    act(() => result.current.refresh());
    await waitFor(() => expect(result.current.failed).toBe(false));
    expect(list).toHaveBeenCalledTimes(2);
  });
});
