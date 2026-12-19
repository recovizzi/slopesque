// @vitest-environment happy-dom
// « Faire de cette page une page texte » in a page's menu (openspec add-book-app, book-app « Liste des pages »,
// « Calque texte riche et modèle « page texte » »): offered for a page that is no text page; chosen, the page has its
// main text over its layers, opens and is written at once, and its menu no longer offers it; a cover never offers it.
import { isTextPage } from '@slopesque/book';
import { squareBook } from '@slopesque/book/fixtures';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { fakeKit } from '../../../draw/editor/test/fake-engine';
import { MemoryBooks } from '../../storage';
import { openSession, type Live } from '../../session/live';
import { StudioProvider } from '../../session/state';
import { PageList } from './PageList';

const sessions: Live[] = [];
const LABEL = 'Faire de cette page une page texte';

async function show() {
  const store = MemoryBooks.open('http://s|text-page');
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
  return { live, b };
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
