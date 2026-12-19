// @vitest-environment happy-dom
// The studio of a book over a store in memory and a fake drawing kit (openspec add-book-app, book-app « Atelier »,
// « Barre du livre », « Enregistrement et versions »; T-150, T-151): wide, the pages' column, the editor and the
// properties' column; normal, the strip and the properties in a drawer; low, the strip folded and a note said once;
// the bar — the title changed in place, the saving state and its failure tried again, « ‹ Page 1 / 4 › » and
// PageUp / PageDown, « Terminer » opening its window on the open book — its outputs, a print risk going back to its
// page (the outputs themselves are finish/'s and publish/'s tests, on a session alone) —; a page
// inserted and the structure undone. « Voir le livre » is preview.test.tsx's.
import { px } from '@slopesque/book';
import { squareBook } from '@slopesque/book/fixtures';
import { addLayer, FULL_PROFILE, makeShape } from '@slopesque/draw';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FrameLayout } from '../../../design';
import { fakeKit } from '../../draw/editor/test/fake-engine';
import { resetLater } from '../memory';
import { MemoryBooks, type BookStore } from '../storage';
import { make } from '../storage/test-support';
import { READ_ONLY, Studio } from './Studio';
import { LOW_NOTE } from './StudioNotes';
import { loadChunksFirst } from '../test-chunks';
import { thumbsCaughtUp } from './test-support';

vi.mock('../preview', async importOriginal => ({
  ...(await importOriginal<typeof import('../preview')>()),
  BookPreview: () => null,
}));

const WIDE: FrameLayout = { width: 'wide', low: false };
const NORMAL: FrameLayout = { width: 'normal', low: false };
const LOW: FrameLayout = { width: 'narrow', low: true };

let store: BookStore,
  n = 0;
const kit = () => fakeKit().kit;

beforeEach(() => resetLater());
afterEach(() => cleanup());

async function show(layout: FrameLayout, b = squareBook()) {
  store = MemoryBooks.open(`http://s|studio-${++n}`);
  await store.create(b);
  const r = render(<Studio store={store} id={b.book.id} onBack={() => {}} kit={kit} layout={layout} saveDelay={0} />);
  await screen.findByRole('navigation', { name: 'Pages' });
  await thumbsCaughtUp();
  return { b, ...r };
}

const navLabel = () => screen.getByTitle('Toutes les pages').textContent;
const lists = () => screen.queryAllByRole('region', { name: 'Pages' });
/** The list of pages with a head (the wide column, the grid): the strip has none. */
const headed = () => lists().filter(l => within(l).queryByRole('heading', { name: 'Pages' }));
const column = () => screen.queryByRole('complementary', { name: 'Propriétés' });
const editorShown = () => document.querySelector('.draw-editor');

loadChunksFirst();

describe('the layouts', () => {
  it('wide: the pages in a column, the editor, the properties in a column (no « Propriétés » button)', async () => {
    await show(WIDE);
    expect(lists()).toHaveLength(1);
    expect(headed()).toHaveLength(1);
    expect(column()).toBeTruthy();
    expect(within(column()!).getByRole('tab', { name: 'Page' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Propriétés' })).toBeNull();
    await waitFor(() => expect(editorShown()).toBeTruthy());
  });

  it('normal: the strip of pages under the editor, « Propriétés » opens the drawer, Échap closes it first', async () => {
    await show(NORMAL);
    expect(lists()).toHaveLength(1);
    expect(headed()).toHaveLength(0);
    expect(column()).toBeNull();
    expect(screen.queryByRole('tab', { name: 'Livre' })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Propriétés' }));
    expect(screen.getByRole('button', { name: 'Fermer les propriétés' })).toBeTruthy();
    fireEvent.keyDown(screen.getByRole('tab', { name: 'Livre' }), { key: 'Escape' });
    expect(screen.queryByRole('tab', { name: 'Livre' })).toBeNull();
    expect(screen.getByRole('region', { name: 'Ma Petite Histoire' })).toBeTruthy();
  });

  it('normal: Échap closes a colour window of the drawer first, then the drawer', async () => {
    await show(NORMAL);
    await userEvent.click(screen.getByRole('button', { name: 'Propriétés' }));
    const panel = screen.getByRole('tabpanel', { name: 'Page' });
    await userEvent.click(within(panel).getByRole('button', { name: 'Autre couleur' }));
    const hex = screen.getByRole('textbox', { name: 'Code hexa' });
    fireEvent.keyDown(hex, { key: 'Escape' });
    expect(screen.queryByRole('textbox', { name: 'Code hexa' })).toBeNull();
    expect(screen.getByRole('tabpanel', { name: 'Page' })).toBeTruthy();
    fireEvent.keyDown(screen.getByRole('button', { name: 'Autre couleur' }), { key: 'Escape' });
    expect(screen.queryByRole('tabpanel', { name: 'Page' })).toBeNull();
  });

  it('normal: « ⊞ » shows every page; Échap closes the grid, not the panel', async () => {
    await show(NORMAL);
    await userEvent.click(screen.getByRole('button', { name: 'Toutes les pages' }));
    const [grid] = headed();
    expect(within(grid!).getByRole('button', { name: 'Fermer la grille' })).toBeTruthy();
    const panel = vi.fn((e: KeyboardEvent) => e.key === 'Escape' && !e.defaultPrevented);
    addEventListener('keydown', panel);
    const thumb = within(grid!).getAllByRole('button', { name: /Couverture/ })[0]!;
    thumb.focus();
    fireEvent.keyDown(thumb, { key: 'Escape' });
    removeEventListener('keydown', panel);
    expect(headed()).toHaveLength(0);
    expect(panel).toHaveReturnedWith(false);
  });

  it('low: no strip, a note said once for the panel’s life', async () => {
    const first = await show(LOW);
    expect(lists()).toHaveLength(0);
    expect(screen.getByText(LOW_NOTE, { exact: false })).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Compris' }));
    expect(screen.queryByText(LOW_NOTE, { exact: false })).toBeNull();
    first.unmount();
    await show(LOW);
    expect(screen.queryByText(LOW_NOTE, { exact: false })).toBeNull();
  });
});

describe('the bar', () => {
  it('« Terminer » opens the outputs’ window, on its presentation; ✕ closes it', async () => {
    await show(WIDE);
    const bar = screen.getByRole('region', { name: 'Ma Petite Histoire' });
    await userEvent.click(within(bar).getByRole('button', { name: /Terminer/ }));
    const win = await screen.findByRole('dialog', { name: 'Terminer « Pipo le petit nuage »' });
    expect(within(win).getByRole('tab', { name: '1 · Présentation', selected: true })).toBeTruthy();
    await userEvent.click(within(win).getAllByRole('button', { name: 'Fermer' })[0]!);
    await waitFor(() => expect(screen.queryByRole('dialog', { name: /Terminer/ })).toBeNull());
  });

  it('« Terminer » › Sorties: the outputs listed; a print risk closes the window on its page, chosen', async () => {
    const b = squareBook();
    const draw = b.pages[2]!.draw;
    const s = makeShape(draw, { shape: 'rect', w: px(20), h: px(20), strokeWidth: 0 }, { x: px(13), y: px(60) });
    const added = addLayer(draw, s, FULL_PROFILE);
    if (!added.ok) throw new Error('refused');
    b.pages[2] = { ...b.pages[2]!, draw: added.doc };
    await show(WIDE, b);
    const bar = screen.getByRole('region', { name: 'Ma Petite Histoire' });
    await userEvent.click(within(bar).getByRole('button', { name: /Terminer/ }));
    const win = await screen.findByRole('dialog', { name: /^Terminer/ });
    await userEvent.click(within(win).getByRole('button', { name: 'Suivant' }));
    for (const name of [/Publier en ligne/, /HTML/, /EPUB/, /\.mph/])
      expect(within(win).getByRole('button', { name })).toBeTruthy();
    await userEvent.click(within(win).getByRole('button', { name: /^PDF/ }));
    await userEvent.click(within(win).getByRole('button', { name: 'Imprimeur' }));
    const report = within(win).getByRole('region', { name: 'Rapport d’impression' });
    await userEvent.click(await within(report).findByRole('button', { name: /fond perdu/ }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: /^Terminer/ })).toBeNull());
    const thumb = screen.getByRole('button', { name: /, 2$/ });
    await waitFor(() => expect(thumb.getAttribute('aria-current')).toBe('page'));
  });

  it('« ‹ Page 1 / 4 › », the arrows and PageUp / PageDown change the page', async () => {
    await show(WIDE);
    expect(navLabel()).toBe('Page 1 / 4');
    await userEvent.click(screen.getByRole('button', { name: 'Page suivante' }));
    expect(navLabel()).toBe('Page 2 / 4');
    fireEvent.keyDown(window, { key: 'PageDown' });
    expect(navLabel()).toBe('Page 3 / 4');
    fireEvent.keyDown(window, { key: 'PageUp' });
    fireEvent.keyDown(window, { key: 'PageUp' });
    fireEvent.keyDown(window, { key: 'PageUp' });
    expect(navLabel()).toBe('C1 / 4');
    expect(screen.getByRole('button', { name: 'Page précédente' }).hasAttribute('disabled')).toBe(true);
  });

  it('« ‹ › » are the round buttons of a pill: the library’s toolbar, whose hover follows its shape', async () => {
    await show(WIDE);
    const pill = screen.getByRole('toolbar', { name: 'Changer de page' });
    expect(pill.classList.contains('lg')).toBe(true);
    for (const name of ['Page précédente', 'Page suivante'])
      expect(within(pill).getByRole('button', { name }).classList.contains('icon-btn')).toBe(true);
    expect(within(screen.getByRole('navigation', { name: 'Pages' })).getByRole('toolbar')).toBe(pill);
  });

  it('the title changed in place, written with its slug', async () => {
    const { b } = await show(WIDE);
    await userEvent.click(screen.getByTitle('Renommer le livre'));
    const field = screen.getByRole('textbox', { name: 'Titre du livre' });
    await userEvent.clear(field);
    await userEvent.type(field, 'Le grand voyage{Enter}');
    expect(screen.getByTitle('Renommer le livre').textContent).toBe('Le grand voyage');
    await waitFor(async () =>
      expect((await store.list())[0]).toMatchObject({ id: b.book.id, title: 'Le grand voyage' }),
    );
  });

  it('a write that fails says so and is tried again on a click', async () => {
    await show(WIDE);
    const status = screen.getByText('Enregistré').closest('[role="status"]')!;
    expect(status).toBeTruthy();
    const spy = vi.spyOn(store, 'writeBook').mockRejectedValueOnce(new Error('disk full'));
    await userEvent.click(screen.getByTitle('Renommer le livre'));
    await userEvent.type(screen.getByRole('textbox', { name: 'Titre du livre' }), ' bis{Enter}');
    const retry = await screen.findByRole('button', { name: /Échec — Réessayer/ });
    // said where the state was: the same live region
    expect(status.contains(retry)).toBe(true);
    await userEvent.click(retry);
    await waitFor(() => expect(within(status as HTMLElement).getByText('Enregistré')).toBeTruthy());
    expect(spy.mock.calls.length).toBeGreaterThanOrEqual(2);
  });
});

describe('a book open in another panel', () => {
  it('is shown read only: said so, the page as a sheet, no title to change, no versions to keep, no page to add', async () => {
    const { made, locks } = await make('opfs');
    const b = squareBook();
    await made.store.create(b);
    await made.store.open(b.book.id);
    const { made: other } = await make('opfs', { scope: made.scope, opfs: made.opfs, locks });
    render(<Studio store={other.store} id={b.book.id} onBack={() => {}} kit={kit} layout={WIDE} />);
    expect(await screen.findByText(READ_ONLY)).toBeTruthy();
    expect(screen.getByText('Lecture seule')).toBeTruthy();
    expect(document.querySelector('.mph-page-still .mph-page-still-blank, .mph-page-still img')).not.toBeNull();
    // the page shown is named: the sheet is all there is to see
    expect(screen.getByRole('img', { name: 'Page 1' })).toBeTruthy();
    expect(document.querySelector('.draw-editor')).toBeNull();
    expect(screen.queryByTitle('Renommer le livre')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Page' })).toBeNull();
    const versions = screen.getByRole('button', { name: /^Versions/ });
    expect(versions.getAttribute('aria-disabled')).toBe('true');
    // the book's properties said, none to change
    await userEvent.click(screen.getByRole('tab', { name: 'Livre' }));
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.queryByRole('button', { name: /Importer une police/ })).toBeNull();
    expect(screen.getByText(b.book.title, { selector: '.list-row-text small' })).toBeTruthy();
    made.store.close(b.book.id);
  });
});

describe('the pages', () => {
  it('« Ajouter une page » inserts a blank page after the open one; the structure undone', async () => {
    await show(WIDE);
    await userEvent.click(screen.getByRole('button', { name: 'Page' }));
    await userEvent.click(screen.getByRole('menuitem', { name: /Page vierge/ }));
    await waitFor(() => expect(navLabel()).toBe('Page 2 / 6'));
    await userEvent.click(screen.getByRole('button', { name: 'Annuler (pages)' }));
    await waitFor(() => expect(navLabel()).toBe('Page 1 / 4'));
  });
});
