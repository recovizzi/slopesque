// @vitest-environment happy-dom
// Livre › Reliure (F-069d): « Non relié » then « Papier » change the book, each a step of the
// structure's history, the covers laid on a page's surface; « Dos carré collé » keeps them; the note says what the
// binding means and what changing it does; Annuler and Rétablir give back the binding and the covers' drawings
// exactly. What printing asks of the pages is not said here. A book read only says its binding.
import { stapledBook, squareBook } from '@slopesque/book/fixtures';
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { fakeKit } from '../../../draw/editor/test/fake-engine';
import { MemoryBooks } from '../../storage';
import { bookAssets } from '../../session/assets';
import { redoStructure, undoStructure } from '../../session/history';
import { openSession, type Live } from '../../session/live';
import { loadPage } from '../../session/pages';
import { StudioProvider } from '../../session/state';
import { BINDING_NOTES, REBIND_NOTE } from './BindingSection';
import { BookFacts } from './BookFacts';
import { PropsPane } from './PropsPane';

let n = 0;
const sessions: Live[] = [];
afterEach(async () => {
  cleanup();
  await Promise.all(sessions.splice(0).map(l => l.close()));
});

async function show(b = squareBook()) {
  const store = MemoryBooks.open(`http://s|binding-${++n}`);
  await store.create(b);
  const o = await store.open(b.book.id);
  if (!o.ok) throw new Error('not opened');
  const live = openSession({ store, book: o.book, writable: true, thumbs: o.thumbs, kit: fakeKit().kit, delay: 0 });
  sessions.push(live);
  live.s.getState().set({ propsTab: 'book' });
  render(
    <StudioProvider value={live.s}>
      <PropsPane live={live} assets={bookAssets(store, b.book.id)} column say={() => {}} onPreview={() => {}} />
    </StudioProvider>,
  );
  return { live, b };
}

const coverDraws = (live: Live) => {
  const { book, slots } = live.s.getState();
  return [book.pages[0].id, book.pages.at(-1)!.id].map(id => slots.get(id)?.page.draw);
};

describe('Livre › Reliure', () => {
  it('« Non relié », then « Papier »: two steps, the note; undone and done again, the covers exactly', async () => {
    const { live, b } = await show();
    const reliure = screen.getByRole('group', { name: 'Reliure' });
    expect(screen.getByText(`${BINDING_NOTES.hardcover} ${REBIND_NOTE}`)).toBeTruthy();
    for (const p of [b.pages[0], b.pages.at(-1)!]) await act(() => loadPage(live, p.id));
    const hard = coverDraws(live);
    await userEvent.click(within(reliure).getByRole('button', { name: /^Non relié/ }));
    await waitFor(() => expect(live.s.getState().book.binding).toEqual({ kind: 'stapled', finish: 'print' }));
    expect(screen.getByText(`${BINDING_NOTES.stapled} ${REBIND_NOTE}`)).toBeTruthy();
    const soft = coverDraws(live);
    expect(soft[0]?.canvas.width).toBeLessThan(hard[0]!.canvas.width);
    await userEvent.click(screen.getByRole('button', { name: 'Papier' }));
    await waitFor(() => expect(live.s.getState().book.binding).toEqual({ kind: 'stapled', finish: 'paper' }));
    expect(live.s.getState().undo).toHaveLength(2);
    await act(() => undoStructure(live));
    await act(() => undoStructure(live));
    expect(live.s.getState().book.binding).toEqual({ kind: 'hardcover' });
    expect(coverDraws(live)).toEqual(hard);
    await waitFor(() => expect(screen.queryByRole('group', { name: 'Finition de la couverture' })).toBeNull());
    await act(() => redoStructure(live));
    expect(coverDraws(live)).toEqual(soft);
    expect(live.s.getState().book.pages.filter(p => p.review)).toHaveLength(2);
  });

  it('« Dos carré collé » from a stapled book: one step, the covers as they were; never the print lines', async () => {
    const s = stapledBook();
    const book = { ...s.book, pages: s.book.pages.filter((_, i) => i !== 1 && i !== 2) };
    const { live } = await show({ book, pages: s.pages.filter(p => book.pages.some(r => r.id === p.id)) });
    expect(screen.queryByText(/il manque/)).toBeNull();
    expect(screen.queryByRole('button', { name: /Ajouter \d+ page/ })).toBeNull();
    for (const p of [book.pages[0], book.pages.at(-1)!]) await act(() => loadPage(live, p.id));
    const before = coverDraws(live);
    await userEvent.click(screen.getByRole('button', { name: /^Dos carré collé/ }));
    await waitFor(() => expect(live.s.getState().book.binding).toEqual({ kind: 'perfectBound', finish: 'print' }));
    expect(screen.getByText(`${BINDING_NOTES.perfectBound} ${REBIND_NOTE}`)).toBeTruthy();
    expect(coverDraws(live)).toEqual(before);
    expect(live.s.getState().undo).toHaveLength(1);
    expect(screen.queryByText(/Moins de 32 pages/)).toBeNull();
  });

  it('a book read only says its binding', () => {
    render(<BookFacts book={stapledBook().book} />);
    expect(screen.getByText('Non relié (agrafé), couverture Impression')).toBeTruthy();
  });
});
