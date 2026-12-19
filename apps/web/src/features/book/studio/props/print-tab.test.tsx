// @vitest-environment happy-dom
// The properties' Impression tab in the studio (book-app « Vérifier une page et l'onglet Impression », « Alertes
// contrôlées »; F-097d, F-097e): the Page tab says « Impression : 1 alerte à vérifier » and opens it on this page;
// « Contrôler » makes the alert « Contrôlé », still listed, the page's line and its dot gone; « Tout le livre » lists
// each page with alerts under its name, an alert of another page chosen opens that page; a book only read changes
// nothing.
import type { Page } from '@slopesque/book';
import { squareBook } from '@slopesque/book/fixtures';
import { addLayer, FULL_PROFILE, makeShape } from '@slopesque/draw';
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { fakeKit } from '../../../draw/editor/test/fake-engine';
import { MemoryBooks } from '../../storage';
import { bookAssets } from '../../session/assets';
import { openSession, type Live } from '../../session/live';
import { loadPage } from '../../session/pages';
import { StudioProvider } from '../../session/state';
import { PropsPane } from './PropsPane';

let n = 0;
const sessions: Live[] = [];

/** The page with a rectangle whose stroke is too thin to print. */
function thin(page: Page): Page {
  const shape = makeShape(page.draw, { shape: 'rect', w: 400, h: 300, strokeWidth: 0.3 }, { x: 600, y: 600 });
  const r = addLayer(page.draw, shape, FULL_PROFILE);
  if (!r.ok) throw new Error('refused');
  return { ...page, draw: r.doc };
}

async function show(writable = true) {
  const store = MemoryBooks.open(`http://s|print-tab-${++n}`);
  const b = squareBook();
  for (const i of [1, 3]) {
    b.pages[i] = thin(b.pages[i]);
    b.book.pages[i] = { ...b.book.pages[i], printAlerts: { warn: 1, danger: 0 } };
  }
  await store.create(b);
  const o = await store.open(b.book.id);
  if (!o.ok) throw new Error('not opened');
  const live = openSession({ store, book: o.book, writable, thumbs: o.thumbs, kit: fakeKit().kit, delay: 0 });
  sessions.push(live);
  await loadPage(live, live.s.getState().current);
  render(
    <StudioProvider value={live.s}>
      <PropsPane live={live} assets={bookAssets(store, b.book.id)} column say={() => {}} onPreview={() => {}} />
    </StudioProvider>,
  );
  return { live, b };
}

afterEach(async () => {
  cleanup();
  await Promise.all(sessions.splice(0).map(l => l.close()));
});

describe('the Impression tab', () => {
  it('opened from the Page tab’s line; « Contrôler »: « Contrôlé », still listed, the line and the dot gone', async () => {
    const { live, b } = await show();
    await userEvent.click(await screen.findByRole('button', { name: /Impression : 1 alerte à vérifier/ }));
    expect(screen.getByRole('tab', { name: 'Impression' }).getAttribute('aria-selected')).toBe('true');
    const list = await screen.findByRole('list', { name: 'Alertes de la page 1' });
    await userEvent.click(within(list).getByRole('button', { name: 'Contrôler' }));
    await waitFor(() => expect(within(list).getByRole('button', { name: 'Contrôlé' })).toBeTruthy());
    expect(within(list).getAllByRole('listitem')).toHaveLength(1);
    const ref = live.s.getState().book.pages.find(p => p.id === b.pages[1].id)!;
    expect(ref.printAlerts).toEqual({ warn: 0, danger: 0 });
    await userEvent.click(screen.getByRole('tab', { name: 'Page' }));
    expect(screen.queryByRole('button', { name: /Impression :/ })).toBeNull();
  });

  it('« Tout le livre »: each page with alerts under its name; another page’s alert opens it', async () => {
    const { live, b } = await show();
    act(() => live.s.getState().set({ propsTab: 'print' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Tout le livre' }));
    const other = await screen.findByRole('region', { name: b.book.pages[3].name });
    expect(screen.getByRole('region', { name: b.book.pages[1].name })).toBeTruthy();
    await userEvent.click(within(other).getByRole('button', { name: /trait/ }));
    await waitFor(() => expect(live.s.getState().current).toBe(b.pages[3].id));
  });

  it('a book only read: the alerts said, nothing to change', async () => {
    await show(false);
    await screen.findByRole('tab', { name: 'Impression' });
    await userEvent.click(screen.getByRole('tab', { name: 'Impression' }));
    await screen.findByRole('list', { name: 'Alertes de la page 1' });
    expect(screen.queryByRole('button', { name: /Contrôl/ })).toBeNull();
  });
});
