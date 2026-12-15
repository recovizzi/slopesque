// @vitest-environment happy-dom
// The page list (openspec add-book-app, book-app « Liste des pages », « Structure du livre »; T-150): the pages grouped
// by spread — the covers, the first and the last pages alone, pairs between —, the page open marked, a click opens a page;
// its menu (a right click) copies and removes a page; Alt + → moves the focused page; the covers never move; the
// grid closes once a page is chosen.
import { squareBook } from '@slopesque/book/fixtures';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeKit } from '../../../draw/editor/test/fake-engine';
import { MemoryBooks } from '../../storage';
import { openSession, type Live } from '../session/live';
import { StudioProvider } from '../session/state';
import { PageList } from './PageList';

type Made = ReturnType<typeof squareBook>;
let n = 0;
const sessions: Live[] = [];

async function show(shape: 'column' | 'strip' | 'grid', onGrid = vi.fn(), edit?: (b: Made) => void) {
  const store = MemoryBooks.open(`http://s|pages-${++n}`);
  const b = squareBook();
  edit?.(b);
  await store.create(b);
  const o = await store.open(b.book.id);
  if (!o.ok) throw new Error('not opened');
  const live = openSession({ store, book: o.book, writable: true, thumbs: o.thumbs, kit: fakeKit().kit, delay: 0 });
  sessions.push(live);
  const r = render(
    <StudioProvider value={live.s}>
      <PageList live={live} shape={shape} onGrid={onGrid} onRename={() => {}} say={() => {}} />
    </StudioProvider>,
  );
  // the page open, its spread and its neighbours read
  await waitFor(() => expect(r.container.querySelector('.mph-thumb-loading')).toBeNull());
  return { live, b, onGrid, ...r };
}

afterEach(async () => {
  cleanup();
  await Promise.all(sessions.splice(0).map(l => l.close()));
});

/** The thumbnail labelled `label` (C1, 1…, C4). */
const thumb = (label: string) => screen.getByRole('button', { name: new RegExp(`, ${label}(,|$)`) });
const ids = (live: Live) => live.s.getState().book.pages.map(p => p.id);

describe('the page list', () => {
  it('by spread: the covers and the first and last pages alone, pairs between; the page open marked', async () => {
    const { container } = await show('column');
    const spreads = [...container.querySelectorAll('.mph-spread')].map(s =>
      [...s.querySelectorAll('.mph-thumb-label')].map(l => l.textContent),
    );
    expect(spreads).toEqual([['C1'], ['1'], ['2', '3'], ['4'], ['C4']]);
    expect(thumb('1').getAttribute('aria-current')).toBe('page');
    expect(screen.getByText('4 + couverture')).toBeTruthy();
  });

  it('its name says what its dots and its tag show: a sound, the print alerts, « À vérifier »', async () => {
    await show('column', vi.fn(), b => {
      const p = b.book.pages[2];
      b.book.pages[2] = { ...p, printAlerts: { warn: 1, danger: 1 }, review: true };
      b.book.sound = {
        ...b.book.sound,
        cues: [{ pageId: p.id, ambianceSoundId: null, silence: true, effectSoundId: null }],
      };
    });
    expect(thumb('2').getAttribute('aria-label')).toBe('Page 2, 2, un son posé, 2 alertes d’impression, à vérifier');
    expect(thumb('3').getAttribute('aria-label')).toBe('Page 3, 3');
  });

  it('a click opens a page; in the grid, it closes the grid', async () => {
    const { live, b, onGrid } = await show('grid');
    await userEvent.click(thumb('3'));
    expect(live.s.getState().current).toBe(b.pages[3].id);
    expect(onGrid).toHaveBeenCalledWith(false);
  });

  it('its menu: « Dupliquer » puts a copy after it, « Supprimer la page » takes it away', async () => {
    const { live, b } = await show('column');
    fireEvent.contextMenu(thumb('2'));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Dupliquer' }));
    await waitFor(() => expect(live.s.getState().book.pages).toHaveLength(8)); // the copy and a blank page
    expect(ids(live)[3]).not.toBe(b.pages[3].id);
    fireEvent.contextMenu(thumb('2'));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Supprimer la page' }));
    await waitFor(() => expect(ids(live)).not.toContain(b.pages[2].id));
  });

  it('Alt + → moves an interior page by one; a cover stays', async () => {
    const { live, b } = await show('strip');
    thumb('1').focus();
    fireEvent.keyDown(thumb('1'), { key: 'ArrowRight', altKey: true });
    await waitFor(() => expect(ids(live).slice(1, 3)).toEqual([b.pages[2].id, b.pages[1].id]));
    fireEvent.keyDown(thumb('C1'), { key: 'ArrowRight', altKey: true });
    expect(ids(live)[0]).toBe(b.pages[0].id);
  });
});
