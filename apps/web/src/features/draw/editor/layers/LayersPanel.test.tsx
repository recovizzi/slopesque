// @vitest-environment happy-dom
// The layers panel on the editor's store: its rows (the top one first), a click, Ctrl + click and Maj + click, renaming in place
// (double click, F2; Entrée keeps, Échap leaves), reordering by a handle's keys and Alt+↑ / ↓, the « ⋯ » and its
// entries per the chosen layers and the profile, in titled sections (Édition, Animation, Calque), Mixer from it, the
// pill and its
// drawer, the limit's « Mixer… », folding the panel on its title.
import { FULL_PROFILE, type EditorProfile, type Refusal } from '@slopesque/draw';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { runCommand } from '../commands';
import { commandFor } from '../keys';
import { LimitNote } from '../overlay/LimitNote';
import { EditorContext } from '../store/context';
import type { EditorStore } from '../store/state';
import { storeOf, withRects } from '../test/docs';
import { LayersPanel } from './LayersPanel';

function mount(o: { profile?: EditorProfile; folded?: boolean; n?: number; onFold?: (f: boolean) => void } = {}) {
  const store = storeOf(withRects(o.n ?? 3), o.profile ?? FULL_PROFILE);
  const view = render(
    <EditorContext value={store}>
      <LimitNote />
      <LayersPanel pill={o.folded ?? false} onFold={o.onFold} />
    </EditorContext>,
  );
  return { store, view };
}
const names = (store: EditorStore) => store.getState().history.present.doc.layers.map(l => l.name);
const ids = (store: EditorStore) => store.getState().history.present.doc.layers.map(l => l.id);
const rows = () => screen.getAllByRole('listitem');
const key = (store: EditorStore, k: string, mods: { ctrlKey?: boolean; altKey?: boolean } = {}) => {
  const c = commandFor({ key: k, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, ...mods }, []);
  if (c) act(() => runCommand(c, store));
};

describe('the rows', () => {
  test('the top layer first, its detail, the count; a click chooses, Ctrl + click adds, Maj + click chooses the range', () => {
    const { store } = mount();
    expect(rows().map(r => within(r).getByRole('button', { pressed: false }).textContent)).toEqual([
      'Rectangle 3Forme',
      'Rectangle 2Forme',
      'Rectangle 1Forme',
    ]);
    expect(screen.getByRole('region', { name: 'Calques' }).textContent).toContain('3/10');
    fireEvent.click(screen.getByText('Rectangle 2'));
    expect(store.getState().selection).toEqual([ids(store)[1]]);
    fireEvent.click(screen.getByText('Rectangle 3'), { ctrlKey: true });
    expect(store.getState().selection).toEqual([ids(store)[1], ids(store)[2]]);
  });

  test('Maj + click chooses every layer of the list between the last chosen one and this one', () => {
    const { store } = mount({ n: 4 });
    const at = (n: number) => ids(store)[n - 1];
    fireEvent.click(screen.getByText('Rectangle 4')); // the top row
    fireEvent.click(screen.getByText('Rectangle 2'), { shiftKey: true });
    expect([...store.getState().selection].sort()).toEqual([at(2), at(3), at(4)].sort());
    fireEvent.click(screen.getByText('Rectangle 1'), { ctrlKey: true });
    expect(store.getState().selection).toHaveLength(4);
    fireEvent.click(screen.getByText('Rectangle 3')); // alone, then Maj + Ctrl adds a range
    fireEvent.click(screen.getByText('Rectangle 1'), { ctrlKey: true, shiftKey: true });
    expect([...store.getState().selection].sort()).toEqual([at(1), at(2), at(3)].sort());
  });

  test('the eye and the lock', () => {
    const { store } = mount();
    fireEvent.click(within(rows()[0]).getByRole('button', { name: 'Masquer' }));
    fireEvent.click(within(rows()[0]).getByRole('button', { name: 'Verrouiller' }));
    expect(store.getState().history.present.doc.layers[2]).toMatchObject({ hidden: true, locked: true });
  });
});

describe('renaming', () => {
  test('a double click makes the name a field: Entrée keeps it, Échap leaves it', () => {
    const { store } = mount();
    fireEvent.doubleClick(screen.getByText('Rectangle 3'));
    const field = screen.getByRole('textbox', { name: 'Nom du calque' });
    fireEvent.change(field, { target: { value: 'Ciel' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(names(store)[2]).toBe('Ciel');
    expect(screen.queryByRole('textbox')).toBeNull();
    fireEvent.doubleClick(screen.getByText('Ciel'));
    const again = screen.getByRole('textbox', { name: 'Nom du calque' });
    fireEvent.change(again, { target: { value: 'Mer' } });
    fireEvent.keyDown(again, { key: 'Escape' });
    expect(names(store)[2]).toBe('Ciel');
  });

  test('F2 renames the chosen layer', () => {
    const { store } = mount();
    act(() => store.getState().select([ids(store)[0]]));
    key(store, 'F2');
    expect(screen.getByRole('textbox', { name: 'Nom du calque' })).toHaveProperty('value', 'Rectangle 1');
  });
});

describe('reordering', () => {
  test('↑ on a handle moves its row up (its layer up the list)', () => {
    const { store } = mount();
    fireEvent.keyDown(within(rows()[1]).getByRole('button', { name: 'Déplacer le calque' }), { key: 'ArrowUp' });
    expect(names(store)).toEqual(['Rectangle 1', 'Rectangle 3', 'Rectangle 2']);
  });

  test('Alt+↑ / Alt+↓ move the chosen layers', () => {
    const { store } = mount();
    act(() => store.getState().select([ids(store)[0]]));
    key(store, 'ArrowUp', { altKey: true });
    expect(names(store)).toEqual(['Rectangle 2', 'Rectangle 1', 'Rectangle 3']);
    key(store, 'ArrowDown', { altKey: true });
    expect(names(store)).toEqual(['Rectangle 1', 'Rectangle 2', 'Rectangle 3']);
  });
});

describe('the « ⋯ »', () => {
  /** The open menu's sections: their title and their entries (an icon button: its name). */
  const sections = () =>
    [...screen.getByRole('menu').querySelectorAll<HTMLElement>('.menu-section')].map(e => [
      e.querySelector('.menu-section-title')?.textContent,
      [...e.querySelectorAll('[role^="menuitem"]')].map(i => i.getAttribute('aria-label') ?? i.textContent),
    ]);
  const EDITION = ['CopierCtrl+C', 'CollerCtrl+V', 'DupliquerCtrl+D', 'RenommerF2'];

  test('on one layer: chosen first; its entries in sections — Édition, Animation, Calque —, Mixer disabled', () => {
    const { store } = mount();
    fireEvent.click(within(rows()[0]).getByRole('button', { name: 'Actions du calque' }));
    expect(store.getState().selection).toEqual([ids(store)[2]]);
    const menu = screen.getByRole('menu', { name: 'Calque Rectangle 3' });
    expect(sections()).toEqual([
      ['Édition', EDITION],
      ['Animation', ['Animer ce calque', 'Faire évoluer']], // a still project: it becomes animated (EvolveItem.tsx)
      [
        'Calque',
        [
          'Mixer les calques choisisCtrl+E',
          'Unir',
          'Soustraire (le haut retire au bas)',
          'Intersection',
          'Exclure',
          'Pixelliser',
          'MonterAlt+↑',
          'DescendreAlt+↓',
          'SupprimerSuppr',
        ],
      ],
    ]);
    expect(within(menu).getByRole('group', { name: 'Édition' })).toBeTruthy();
    expect(within(menu).getByRole('menuitem', { name: /Mixer/ }).getAttribute('aria-disabled')).toBe('true');
  });

  test('two chosen: the same sections, « Animer ensemble », « Faire évoluer » for both', () => {
    const { store } = mount();
    act(() => store.getState().select(ids(store).slice(1)));
    fireEvent.click(within(rows()[0]).getByRole('button', { name: 'Actions du calque' }));
    expect(sections().map(([title]) => title)).toEqual(['Édition', 'Animation', 'Calque']);
    expect(sections()[1][1]).toEqual(['Animer ensemble', 'Faire évoluer']);
    expect(screen.getByRole('menuitem', { name: 'Faire évoluer' }).getAttribute('aria-disabled')).not.toBe('true');
  });

  test('two chosen: « Mixer en un vecteur » mixes them, in one step', async () => {
    const { store } = mount();
    act(() => store.getState().select(ids(store).slice(1)));
    fireEvent.click(within(rows()[0]).getByRole('button', { name: 'Actions du calque' }));
    expect(screen.getByText('2 calques')).toBeTruthy();
    fireEvent.click(screen.getByRole('menuitem', { name: /Mixer en un vecteur/ }));
    await waitFor(() =>
      expect(store.getState().history.present.doc.layers.map(l => l.kind)).toEqual(['shape', 'vector']),
    );
    expect(screen.queryByRole('menu')).toBeNull();
  });

  test('a profile without mixing: neither Mixer nor Combiner nor Pixelliser', () => {
    mount({ profile: { ...FULL_PROFILE, mix: { vector: false, booleans: false, raster: false } } });
    fireEvent.click(within(rows()[0]).getByRole('button', { name: 'Actions du calque' }));
    expect(sections()).toEqual([
      ['Édition', EDITION],
      ['Animation', ['Animer ce calque', 'Faire évoluer']],
      ['Calque', ['MonterAlt+↑', 'DescendreAlt+↓', 'SupprimerSuppr']],
    ]);
  });

  test('a profile without animation: its « Animation » section has no entry (not shown)', () => {
    mount({ profile: { ...FULL_PROFILE, animation: null, comp: null } });
    fireEvent.click(within(rows()[0]).getByRole('button', { name: 'Actions du calque' }));
    expect(sections().find(([title]) => title === 'Animation')?.[1]).toEqual([]);
  });

  test('Supprimer removes the chosen layers; Échap closes', () => {
    const { store } = mount();
    fireEvent.click(within(rows()[0]).getByRole('button', { name: 'Actions du calque' }));
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(screen.queryByRole('menu')).toBeNull();
    fireEvent.click(within(rows()[0]).getByRole('button', { name: 'Actions du calque' }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Supprimer/ }));
    expect(names(store)).toEqual(['Rectangle 1', 'Rectangle 2']);
  });
});

test('narrow: a pill « Calques 3/10 » opens the panel as a drawer, « Fermer » folds it', () => {
  mount({ folded: true });
  expect(screen.queryByRole('region')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Calques 3/10' }));
  expect(screen.getByRole('region', { name: 'Calques' })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Fermer' }));
  expect(screen.queryByRole('region')).toBeNull();
});

test('the 11th layer: « Mixer… » chooses the layers of that kind and opens their « ⋯ »', () => {
  const { store } = mount({ n: 10 });
  const refusal: Refusal = { kind: 'layers', limit: 10, count: 10 };
  act(() => store.getState().set({ notice: { kind: 'limit', refusal, adding: 'shape' } }));
  expect(screen.getByText('10 calques au plus (10/10)')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Mixer…' }));
  expect(store.getState().selection).toHaveLength(10);
  expect(screen.getByRole('menuitem', { name: /Mixer en un vecteur/ })).toBeTruthy();
});

describe('folding the panel on its title', () => {
  test('the chevron folds it to « Calques 3/10 » and unfolds it, the host told each time', () => {
    const told: boolean[] = [];
    const { store } = mount({ onFold: f => told.push(f) });
    fireEvent.click(screen.getByRole('button', { name: 'Replier les calques' }));
    expect(screen.queryAllByRole('listitem')).toHaveLength(0);
    expect(screen.getByRole('region', { name: 'Calques' }).textContent).toBe('Calques3/10');
    expect(store.getState().layersFolded).toBe(true);
    const unfold = screen.getByRole('button', { name: 'Déplier les calques' });
    expect(unfold.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(unfold);
    expect(rows()).toHaveLength(3);
    expect(told).toEqual([true, false]);
  });

  test('unfolded the time of a renaming, folded again after; no chevron in the pill', () => {
    const { store } = mount();
    act(() => store.getState().set({ layersFolded: true }));
    expect(screen.queryAllByRole('listitem')).toHaveLength(0);
    act(() => store.getState().select([ids(store)[0]]));
    key(store, 'F2');
    fireEvent.keyDown(screen.getByRole('textbox', { name: 'Nom du calque' }), { key: 'Escape' });
    expect(screen.queryAllByRole('listitem')).toHaveLength(0);
    expect(store.getState().layersFolded).toBe(true);
    cleanup();
    mount({ folded: true });
    expect(screen.queryByRole('button', { name: /Replier les calques|Déplier les calques/ })).toBeNull();
  });
});
