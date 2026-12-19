// @vitest-environment happy-dom
// Ma Petite Histoire over books in memory (openspec add-book-app, « Accueil », « Nouveau livre », « Paramètres de
// l'application »): the empty home, a book made (title required, the Paramètres' author, even pages) and opened in the
// studio's frame, back to its card; a card's menu — duplicate, to another format too, rename, delete for good —; a
// file that is no `.mph` refused; the author changed in the Paramètres given to the next book; the automatic backup
// refused outside the extension, the switch left off; every book saved at once.
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useStore } from '../../app/store';
import { resetApps } from '../apps/testing';
import { AUTO_MISSING } from './backup';
import { TITLE_MISSING } from './home/NewBook';
import { Library } from './Library';
import { resetLater } from './memory';
import { resetSettings } from './settings';
import { MemoryBooks, MPH_ERRORS, type BookStore } from './storage';
import { loadChunksFirst } from './test-chunks';

vi.mock('../draw/editor/fabric', async () => {
  const { fakeKit } = await import('../draw/editor/test/fake-engine');
  return { createFabric: () => fakeKit().kit };
});

let n = 0,
  scope = '',
  store: BookStore;

beforeEach(() => {
  localStorage.clear();
  resetSettings();
  resetLater();
  scope = `http://s|reader-${++n}`;
  resetApps(scope);
  store = MemoryBooks.open(scope);
  useStore.setState({ toasts: [] });
});

/** The studio opened (its chunk loaded before: test-chunks.ts), on a busy machine. */
const OPENING = 8000;
loadChunksFirst();
const show = () => render(<Library scope={scope} store={store} />);
const toasts = () => useStore.getState().toasts.map(t => t.message);

async function makeBook(title: string) {
  const first = screen.queryByRole('button', { name: 'Créer mon premier livre' });
  if (first) await userEvent.click(first);
  else {
    await userEvent.click(screen.getByRole('button', { name: /Nouveau livre/ }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'Nouveau livre…' }));
  }
  const dialog = screen.getByRole('dialog', { name: 'Nouveau livre' });
  await userEvent.type(within(dialog).getByRole('textbox', { name: 'Titre' }), title);
  await userEvent.click(within(dialog).getByRole('button', { name: 'Créer' }));
  await screen.findByRole('button', { name: 'Retour' }, { timeout: OPENING });
  await userEvent.click(screen.getByRole('button', { name: 'Retour' }));
  await screen.findByText(title, { selector: '.mph-book-title' });
}

describe('Ma Petite Histoire', { timeout: 3 * OPENING }, () => {
  it('invites to make the first book, which opens in the studio, then shows on the home', async () => {
    show();
    expect(await screen.findByText('Pas encore de livre. Un titre, un format, et c’est parti.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Paramètres' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Importer un projet .mph' })).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Créer mon premier livre' }));
    const dialog = screen.getByRole('dialog', { name: 'Nouveau livre' });
    expect(within(dialog).getByRole('textbox', { name: /^Auteur/ })).toHaveProperty('value', 'gente personne');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Créer' }));
    expect(within(dialog).getByText(TITLE_MISSING)).toBeTruthy();
    await userEvent.type(within(dialog).getByRole('textbox', { name: /^Titre/ }), 'Pipo, le p’tit nuage !');
    await userEvent.click(within(dialog).getByRole('button', { name: /^Portrait/ }));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Créer' }));
    expect(
      await screen.findByText('Pipo, le p’tit nuage !', { selector: '.mph-studio-title' }, { timeout: OPENING }),
    ).toBeTruthy();
    expect((await screen.findByTitle('Toutes les pages')).textContent).toBe('Page 1 / 12');
    const [meta] = await store.list();
    expect(meta).toMatchObject({ shape: 'portrait', pageCount: 14, author: 'gente personne' });
    await userEvent.click(screen.getByRole('button', { name: 'Retour' }));
    expect(await screen.findByText('Pipo, le p’tit nuage !', { selector: '.mph-book-title' })).toBeTruthy();
    expect(screen.getByText(/Dans ce navigateur|En mémoire seulement/).textContent).toContain('1 livre');
  });

  it('duplicates, renames and deletes a book from its menu', async () => {
    show();
    await screen.findByText('Pas encore de livre. Un titre, un format, et c’est parti.');
    await makeBook('Pipo');
    await userEvent.click(screen.getByRole('button', { name: 'Actions : Pipo' }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'Dupliquer' }));
    expect(await screen.findByText('Pipo (copie)', { selector: '.mph-book-title' })).toBeTruthy();

    await userEvent.click(screen.getByRole('button', { name: 'Actions : Pipo (copie)' }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'Renommer…' }));
    const rename = screen.getByRole('dialog', { name: 'Renommer le livre' });
    const field = within(rename).getByRole('textbox', { name: 'Titre' });
    await userEvent.clear(field);
    await userEvent.type(field, 'Nuage');
    await userEvent.click(within(rename).getByRole('button', { name: 'Renommer' }));
    expect(await screen.findByText('Nuage', { selector: '.mph-book-title' })).toBeTruthy();

    await userEvent.click(screen.getByRole('button', { name: 'Actions : Nuage' }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'Supprimer…' }));
    const confirm = screen.getByRole('alertdialog', { name: 'Supprimer ce livre ?' });
    expect(confirm.textContent).toContain(
      'C’est définitif : pas de corbeille. Ses sauvegardes .mph dans Téléchargements restent.',
    );
    expect(confirm.textContent).not.toContain('aperçus'); // not online: nothing said of its previews
    await userEvent.click(within(confirm).getByRole('button', { name: 'Supprimer' }));
    await waitFor(() => expect(screen.queryByText('Nuage', { selector: '.mph-book-title' })).toBeNull());
    expect((await store.list()).map(b => b.title)).toEqual(['Pipo']);
  });

  it('duplicates a square book to the landscape format, its pages marked « à vérifier », the square one unchanged', async () => {
    show();
    await screen.findByText('Pas encore de livre. Un titre, un format, et c’est parti.');
    await makeBook('Pipo');
    await userEvent.click(screen.getByRole('button', { name: 'Actions : Pipo' }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'Dupliquer vers un autre format…' }));
    const dialog = screen.getByRole('dialog', { name: 'Dupliquer vers un autre format' });
    const square = within(dialog).getByRole('button', { name: /^Carré/ });
    expect(square.hasAttribute('disabled')).toBe(true);
    expect(square.getAttribute('aria-current')).not.toBeNull();
    expect(square.textContent).toContain('Format actuel');
    await userEvent.click(within(dialog).getByRole('button', { name: /^Paysage/ }));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Dupliquer' }));
    expect(await screen.findByText('Pipo (copie)', { selector: '.mph-book-title' })).toBeTruthy();
    expect(screen.queryByRole('dialog', { name: 'Dupliquer vers un autre format' })).toBeNull();
    await waitFor(() => expect(toasts()).toContain('« Pipo (copie) » est prêt : ses pages sont à vérifier.'));
    const metas = await store.list();
    const copy = metas.find(m => m.title === 'Pipo (copie)');
    const original = metas.find(m => m.title === 'Pipo');
    expect(copy?.shape).toBe('landscape');
    expect(original?.shape).toBe('square');
    const opened = copy && (await store.open(copy.id));
    if (!opened?.ok) throw new Error('the copy does not open');
    expect(opened.book.pages.every(p => p.review)).toBe(true);
    const page = await store.readPage(opened.book.id, opened.book.pages[1].id);
    if (!page.ok) throw new Error('no page');
    expect(page.page.draw.canvas.width).toBeGreaterThan(page.page.draw.canvas.height);
    store.close(opened.book.id);
  });

  it('refuses a dropped file that is no .mph', async () => {
    show();
    const home = await screen.findByLabelText('Ma Petite Histoire');
    const file = new File(['x'], 'photo.png', { type: 'image/png' });
    const zone = home.querySelector('.mph-home-body');
    if (!zone) throw new Error('no drop zone');
    act(() => {
      fireEvent.drop(zone, { dataTransfer: { files: [file], types: ['Files'] } });
    });
    expect(await store.list()).toEqual([]);
    const input = home.querySelector('input[type="file"]');
    if (!(input instanceof HTMLInputElement)) throw new Error('no file input');
    fireEvent.change(input, { target: { files: [file] } });
    await waitFor(() => expect(toasts()).toContain(MPH_ERRORS['not-zip']));
  });

  it('gives the Paramètres’ author to the next book, and says why the automatic backup stays off', async () => {
    show();
    await screen.findByText('Pas encore de livre. Un titre, un format, et c’est parti.');
    await userEvent.click(screen.getByRole('button', { name: 'Paramètres' }));
    const settings = screen.getByRole('dialog', { name: 'Paramètres' });
    const name = within(settings).getByRole('textbox', { name: /^Nom d’auteur/ });
    await userEvent.clear(name);
    await userEvent.type(name, 'Léa');
    await userEvent.click(within(settings).getByRole('tab', { name: 'Stockage' }));
    expect(within(settings).getByText(/Désinstaller l’extension efface tes livres|ne seront pas gardés/)).toBeTruthy();
    const auto = within(settings).getByRole('switch', { name: /Sauvegarde automatique/ });
    await userEvent.click(auto);
    expect(await within(settings).findByText(AUTO_MISSING)).toBeTruthy();
    expect(auto.getAttribute('aria-checked')).toBe('false');
    await userEvent.click(within(settings).getByRole('button', { name: 'Fermer' }));
    await userEvent.click(screen.getByRole('button', { name: 'Créer mon premier livre' }));
    expect(screen.getByRole('textbox', { name: /^Auteur/ })).toHaveProperty('value', 'Léa');
  });

  it('saves every book at once from Paramètres › Stockage, each backup dated', async () => {
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    show();
    await screen.findByText('Pas encore de livre. Un titre, un format, et c’est parti.');
    await makeBook('Pipo');
    await makeBook('Le loup');
    await userEvent.click(screen.getByRole('button', { name: 'Paramètres' }));
    const settings = screen.getByRole('dialog', { name: 'Paramètres' });
    await userEvent.click(within(settings).getByRole('tab', { name: 'Stockage' }));
    expect(within(settings).getAllByText(/^jamais sauvegardé/)).toHaveLength(2);
    await userEvent.click(within(settings).getByRole('button', { name: 'Tout sauvegarder maintenant (.mph)' }));
    await waitFor(() => expect(toasts()).toContain('Les 2 livres sont sauvegardés.'));
    expect(click).toHaveBeenCalledTimes(2);
    expect((await store.list()).every(m => m.backupAt !== null)).toBe(true);
    expect(await within(settings).findAllByText(/^sauvegardé/)).toHaveLength(2);
    vi.restoreAllMocks();
  });

  it('opens a book held by another panel read only', async () => {
    const other = MemoryBooks.open(scope, { locks: { take: () => Promise.resolve(null) } });
    store = other;
    const { createBook } = await import('@slopesque/book');
    const b = createBook({ title: 'Ailleurs', author: 'Léa', shape: 'square' });
    await store.create(b);
    show();
    await userEvent.click(await screen.findByText('Ailleurs', { selector: '.mph-book-title' }));
    expect(await screen.findByText(/Ce livre est ouvert ailleurs/)).toBeTruthy();
    expect(screen.getByText('Lecture seule')).toBeTruthy();
    vi.restoreAllMocks();
  });
});
