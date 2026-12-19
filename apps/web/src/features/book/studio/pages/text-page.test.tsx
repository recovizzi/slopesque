// @vitest-environment happy-dom
// « Faire de cette page une page texte » in a page's menu (openspec add-book-app, book-app « Liste des pages »,
// « Calque texte riche et modèle « page texte » »): offered for a page that is no text page; chosen, the page has its
// main text over its layers, opens and is written at once, and its menu no longer offers it; a cover never offers it.
// « Ajuster la zone aux marges », offered by a text page's menu and its Page tab only, lays its main text back.
import { isTextPage } from '@slopesque/book';
import { squareBook } from '@slopesque/book/fixtures';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeKit } from '../../../draw/editor/test/fake-engine';
import { bookAssets } from '../../session/assets';
import { openSession, type Live } from '../../session/live';
import { StudioProvider } from '../../session/state';
import { MemoryBooks } from '../../storage';
import { changeDraw, makeTextPage } from '../actions';
import { PageTab } from '../props/PageTab';
import { PageList } from './PageList';

const sessions: Live[] = [];
const LABEL = 'Faire de cette page une page texte';

let n = 0;

async function show() {
  const store = MemoryBooks.open(`http://s|text-page-${++n}`);
  const b = squareBook();
  await store.create(b);
  const o = await store.open(b.book.id);
  if (!o.ok) throw new Error('not opened');
  const live = openSession({ store, book: o.book, writable: true, thumbs: o.thumbs, kit: fakeKit().kit, delay: 0 });
  sessions.push(live);
  const r = render(
    <StudioProvider value={live.s}>
      <PageList live={live} shape="column" onGrid={() => {}} onRename={() => {}} say={() => {}} />
    </StudioProvider>,
  );
  await waitFor(() => expect(r.container.querySelector('.mph-thumb-loading')).toBeNull());
  return { live, b, store };
}

const FIT = 'Ajuster la zone aux marges';

/** The page `id` made a text page, its main text then moved off its zone: where it was laid, and where it is. */
async function moved(live: Live, id: string) {
  expect(await makeTextPage(live, id)).toBe('made');
  const main = () => {
    const page = live.s.getState().slots.get(id)!.page;
    return page.draw.layers.find(l => l.id === page.mainText)!.t;
  };
  const laid = main();
  await changeDraw(live, id, d => ({
    ...d,
    layers: d.layers.map(l => (l.kind === 'rich' ? { ...l, t: { ...l.t, x: l.t.x + 60, y: l.t.y + 30 } } : l)),
  }));
  expect(main()).not.toEqual(laid);
  return { laid, main };
}

afterEach(async () => {
  cleanup();
  await Promise.all(sessions.splice(0).map(l => l.close()));
});

const thumb = (label: string) => screen.getByRole('button', { name: new RegExp(`, ${label}(,|$)`) });

describe('« Faire de cette page une page texte »', () => {
  it('makes a page a text page, opened to be written; then no longer offered', async () => {
    const { live, b } = await show();
    const id = b.pages[2].id;
    fireEvent.contextMenu(thumb('2'));
    await userEvent.click(await screen.findByRole('menuitem', { name: LABEL }));
    await waitFor(() => expect(live.s.getState().current).toBe(id));
    const page = live.s.getState().slots.get(id)!.page;
    expect(isTextPage(page)).toBe(true);
    expect(live.s.getState().writeOnOpen).toBe(id);
    fireEvent.contextMenu(thumb('2'));
    await screen.findByRole('menuitem', { name: 'Dupliquer' });
    expect(screen.queryByRole('menuitem', { name: LABEL })).toBeNull();
  });

  it('a cover never offers it', async () => {
    await show();
    fireEvent.contextMenu(thumb('C1'));
    await screen.findByRole('menuitem', { name: 'Ouvrir' });
    expect(screen.queryByRole('menuitem', { name: LABEL })).toBeNull();
  });
});

describe('« Ajuster la zone aux marges »', () => {
  it('in a text page’s menu: its main text back at the margins; not offered by a page that is none', async () => {
    const { live, b } = await show();
    fireEvent.contextMenu(thumb('3'));
    await screen.findByRole('menuitem', { name: 'Dupliquer' });
    expect(screen.queryByRole('menuitem', { name: FIT })).toBeNull();
    await userEvent.keyboard('{Escape}');
    const { laid, main } = await moved(live, b.pages[2].id);
    fireEvent.contextMenu(thumb('2'));
    await userEvent.click(await screen.findByRole('menuitem', { name: FIT }));
    await waitFor(() => expect(main()).toEqual(laid));
  });

  it('in the Page tab of a text page, said once done', async () => {
    const { live, b, store } = await show();
    const id = b.pages[1].id;
    expect(live.s.getState().current).toBe(id);
    const { laid, main } = await moved(live, id);
    const say = vi.fn();
    render(
      <StudioProvider value={live.s}>
        <PageTab live={live} assets={bookAssets(store, b.book.id)} say={say} naming={false} />
      </StudioProvider>,
    );
    await userEvent.click(screen.getByRole('button', { name: FIT }));
    await waitFor(() => expect(say).toHaveBeenCalledWith('Zone de texte ajustée aux marges.'));
    expect(main()).toEqual(laid);
  });
});
