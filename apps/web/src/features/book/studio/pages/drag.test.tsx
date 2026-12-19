// @vitest-environment happy-dom
// A page moved by the mouse in the page list (book-app « Liste des pages »): past a few pixels it is held and lands
// on the page it is let go over, the click that ends the drag opens nothing; Escape cancels it (the page stays, what
// is let go after does nothing); a drag that ends outside the pages leaves the next Entrée on a page its own;
// unmounted in the middle of a drag, nothing moves later.
import { act, fireEvent, renderHook, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { useEscape } from '../../../../design';
import { fakeKit } from '../../../draw/editor/test/fake-engine';
import { ids, pageListOf, thumb } from './test-support';

const show = pageListOf(fakeKit().kit);

/** The element under the point (the list's layout is not computed here). */
const pointAt = (el: Element | null) => vi.spyOn(document, 'elementFromPoint').mockReturnValue(el);
const press = (el: HTMLElement) =>
  fireEvent.pointerDown(el, { pointerType: 'mouse', button: 0, clientX: 10, clientY: 10 });
const moveTo = (x: number) => fireEvent.pointerMove(window, { pointerType: 'mouse', clientX: x, clientY: 10 });
const letGo = (x: number) => fireEvent.pointerUp(window, { pointerType: 'mouse', clientX: x, clientY: 10 });

describe('by the mouse', () => {
  it('a few pixels are a click; past them the page is held and lands where it is let go, no click after', async () => {
    const { live, b } = await show('strip');
    pointAt(thumb('4'));
    press(thumb('2'));
    moveTo(13);
    expect(thumb('2').className).not.toContain('is-held');
    moveTo(120);
    expect(thumb('2').className).toContain('is-held');
    expect(thumb('4').className).toContain('is-drop');
    letGo(120);
    fireEvent.click(document.querySelector<HTMLElement>(`[data-page="${b.pages[2].id}"]`)!);
    await waitFor(() => expect(ids(live).indexOf(b.pages[2].id)).toBe(4));
    expect(live.s.getState().current).toBe(b.pages[1].id);
  });

  it('Escape cancels a drag: the page stays, nothing else closes, letting go does nothing', async () => {
    const { live, b } = await show('strip');
    pointAt(thumb('3'));
    press(thumb('1'));
    moveTo(120);
    expect(thumb('3').className).toContain('is-drop');
    const layer = vi.fn();
    renderHook(() => useEscape(layer));
    const panel = vi.fn();
    const shell = (e: KeyboardEvent) => void (e.key === 'Escape' && !e.defaultPrevented && panel());
    window.addEventListener('keydown', shell);
    fireEvent.keyDown(document.body, { key: 'Escape' });
    window.removeEventListener('keydown', shell);
    expect(layer).not.toHaveBeenCalled();
    expect(panel).not.toHaveBeenCalled();
    expect(document.querySelectorAll('.is-held, .is-drop')).toHaveLength(0);
    moveTo(130);
    letGo(130);
    await act(() => new Promise(r => setTimeout(r, 30)));
    expect(ids(live)).toEqual(b.pages.map(p => p.id));
    expect(live.s.getState().undo).toHaveLength(0);
  });

  it('a drag let go outside the pages: the next Entrée on a page opens it', async () => {
    const { live, b } = await show('strip');
    pointAt(null);
    press(thumb('1'));
    moveTo(120);
    letGo(120);
    await act(() => new Promise(r => setTimeout(r)));
    expect(ids(live)).toEqual(b.pages.map(p => p.id));
    thumb('2').focus();
    await userEvent.keyboard('{Enter}');
    expect(live.s.getState().current).toBe(b.pages[2].id);
  });

  it('unmounted in the middle of a drag: nothing moves later', async () => {
    const { live, b, unmount } = await show('strip');
    pointAt(thumb('3'));
    press(thumb('1'));
    moveTo(120);
    unmount();
    moveTo(130);
    letGo(130);
    await act(() => new Promise(r => setTimeout(r, 30)));
    expect(ids(live)).toEqual(b.pages.map(p => p.id));
  });
});
