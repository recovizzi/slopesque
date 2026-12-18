// @vitest-environment happy-dom
// The page list (openspec add-book-app, book-app « Liste des pages », « Structure du livre »; T-150): the pages grouped
// by spread — the covers, the first and the last pages alone, pairs between —, the page open marked, a click opens a
// page; its menu (a right click, its « ⋯ ») copies and removes a page, « Vérifier » a page with an alert to check;
// Alt + → moves the focused page; a finger's long press then a drag moves a page (a swipe scrolls, the long press opens
// no menu); the covers never move; the grid closes once a page is chosen.
import { squareBook } from '@slopesque/book/fixtures';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeKit } from '../../../draw/editor/test/fake-engine';
import { MemoryBooks } from '../../storage';
import { openSession, type Live } from '../session/live';
import { StudioProvider } from '../session/state';
import { TOUCH_HOLD_MS } from './drag';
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
  vi.useRealTimers();
  vi.restoreAllMocks();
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

  it('« Vérifier » when an alert is still to check: the page open, the Impression tab on this page', async () => {
    const { live, b } = await show('column', vi.fn(), m => {
      m.book.pages[2] = { ...m.book.pages[2], printAlerts: { warn: 1, danger: 0 } };
    });
    fireEvent.contextMenu(thumb('3'));
    expect(screen.queryByRole('menuitem', { name: 'Vérifier' })).toBeNull();
    await userEvent.keyboard('{Escape}');
    fireEvent.contextMenu(thumb('2'));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Vérifier' }));
    expect(live.s.getState()).toMatchObject({
      current: b.pages[2].id,
      propsOpen: true,
      propsTab: 'print',
      printFilter: 'page',
    });
  });

  it('Alt + → moves an interior page by one; a cover stays', async () => {
    const { live, b } = await show('strip');
    thumb('1').focus();
    fireEvent.keyDown(thumb('1'), { key: 'ArrowRight', altKey: true });
    await waitFor(() => expect(ids(live).slice(1, 3)).toEqual([b.pages[2].id, b.pages[1].id]));
    fireEvent.keyDown(thumb('C1'), { key: 'ArrowRight', altKey: true });
    expect(ids(live)[0]).toBe(b.pages[0].id);
  });

  it('Alt + → twice carries a page into the next spread, the focus kept on it', async () => {
    const { live, b } = await show('strip');
    const moved = b.pages[1].id;
    const focused = () => (document.activeElement as HTMLElement | null)?.dataset.page;
    thumb('1').focus();
    fireEvent.keyDown(thumb('1'), { key: 'ArrowRight', altKey: true });
    await waitFor(() => expect(ids(live).indexOf(moved)).toBe(2));
    expect(focused()).toBe(moved);
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight', altKey: true });
    await waitFor(() => expect(ids(live).indexOf(moved)).toBe(3));
    await waitFor(() => expect(focused()).toBe(moved));
  });

  it('Ctrl+Z undoes a move in the list, Ctrl+Y and Ctrl+Maj+Z do it again; Ctrl+Alt+Z is not theirs', async () => {
    const { live, b } = await show('column');
    const first = ids(live);
    fireEvent.keyDown(thumb('1'), { key: 'ArrowRight', altKey: true });
    await waitFor(() => expect(ids(live)[2]).toBe(b.pages[1].id));
    const moved = ids(live);
    const list = screen.getByRole('region', { name: 'Pages' });
    fireEvent.keyDown(list, { key: 'z', ctrlKey: true, altKey: true });
    expect(ids(live)).toEqual(moved);
    fireEvent.keyDown(list, { key: 'z', ctrlKey: true });
    await waitFor(() => expect(ids(live)).toEqual(first));
    fireEvent.keyDown(list, { key: 'y', ctrlKey: true });
    await waitFor(() => expect(ids(live)).toEqual(moved));
    fireEvent.keyDown(list, { key: 'z', ctrlKey: true });
    await waitFor(() => expect(ids(live)).toEqual(first));
    fireEvent.keyDown(list, { key: 'Z', ctrlKey: true, shiftKey: true });
    await waitFor(() => expect(ids(live)).toEqual(moved));
  });

  it('its « ⋯ » opens its menu; Escape gives the focus back to it', async () => {
    const { live, b } = await show('strip');
    const more = screen.getByRole('button', { name: `Actions : ${b.book.pages[2].name}` });
    await userEvent.click(more);
    expect(screen.getByRole('menu', { name: 'Page 2' })).toBeTruthy();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('menu', { name: 'Page 2' })).toBeNull();
    expect(document.activeElement).toBe(more);
    await userEvent.click(more);
    await userEvent.click(screen.getByRole('menuitem', { name: 'Supprimer la page' }));
    await waitFor(() => expect(ids(live)).not.toContain(b.pages[2].id));
  });
});

describe('by touch', () => {
  const finger = (el: HTMLElement, x = 10) =>
    fireEvent.pointerDown(el, { pointerType: 'touch', button: 0, clientX: x, clientY: 10 });
  /** Runs a gesture with the hold's clock faked (the rest of the list keeps the real one). */
  const gesture = (f: (wait: (ms: number) => void) => void) => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try {
      f(ms => act(() => vi.advanceTimersByTime(ms)));
    } finally {
      vi.useRealTimers();
    }
  };
  /** The page under the point (the list's layout is not computed here). */
  const pointAt = (el: HTMLElement) => vi.spyOn(document, 'elementFromPoint').mockReturnValue(el);
  /** A touch move over the list: held back (true) or left to scroll it. */
  const touchMove = () => {
    const e = new Event('touchmove', { cancelable: true, bubbles: true });
    thumb('C1').dispatchEvent(e);
    return e.defaultPrevented;
  };

  it('a long press picks a page up (held), a drag lands it on another; no menu opens', async () => {
    const { live, b } = await show('strip');
    const page = thumb('1');
    gesture(wait => {
      finger(page);
      wait(TOUCH_HOLD_MS + 20);
      expect(page.className).toContain('is-held');
      // the browser's own menu of the long press: held back, the page's not opened
      expect(fireEvent.contextMenu(page, { clientX: 10, clientY: 10 })).toBe(false);
      expect(screen.queryByRole('menu')).toBeNull();
      // the touch moves are held back: the list doesn't scroll under the page dragged
      expect(touchMove()).toBe(true);
      pointAt(thumb('3'));
      fireEvent.pointerMove(page, { pointerType: 'touch', clientX: 120, clientY: 10 });
      expect(thumb('3').className).toContain('is-drop');
      fireEvent.pointerUp(page, { pointerType: 'touch', clientX: 120, clientY: 10 });
    });
    await waitFor(() => expect(ids(live).indexOf(b.pages[1].id)).toBe(3));
    // the page, moved to another spread, is a new element there: no longer held
    expect(document.querySelectorAll('.is-held, .is-drop')).toHaveLength(0);
    expect(touchMove()).toBe(false);
    // the click that may end the press is not a click
    fireEvent.click(document.querySelector<HTMLElement>(`[data-page="${b.pages[1].id}"]`)!);
    expect(live.s.getState().current).toBe(b.pages[1].id);
  });

  it('a swipe scrolls: a finger that moves before the hold picks nothing up', async () => {
    const { live, b } = await show('strip');
    const page = thumb('1');
    gesture(wait => {
      finger(page);
      fireEvent.pointerMove(page, { pointerType: 'touch', clientX: 40, clientY: 10 });
      wait(TOUCH_HOLD_MS + 20);
      expect(page.className).not.toContain('is-held');
      expect(touchMove()).toBe(false);
      pointAt(thumb('3'));
      fireEvent.pointerUp(page, { pointerType: 'touch', clientX: 120, clientY: 10 });
    });
    expect(ids(live)).toEqual(b.pages.map(p => p.id));
  });

  it('a cover held is not picked up; a short tap opens a page', async () => {
    const { live, b } = await show('strip');
    gesture(wait => {
      finger(thumb('C1'));
      wait(TOUCH_HOLD_MS + 20);
      expect(thumb('C1').className).not.toContain('is-held');
      fireEvent.pointerUp(thumb('C1'), { pointerType: 'touch' });
      finger(thumb('2'));
      wait(100);
      fireEvent.pointerUp(thumb('2'), { pointerType: 'touch' });
      expect(thumb('2').className).not.toContain('is-held');
    });
    await userEvent.click(thumb('2'));
    await waitFor(() => expect(live.s.getState().current).toBe(b.pages[2].id));
  });
});
