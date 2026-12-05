// @vitest-environment happy-dom
// The frame strip: only in an animated document; a click, Maj + click, « Tout »; the « ⋯ » acting on the selection;
// the playback (fake timers) leaving the selection alone; the onion skin given to the engine; folded to a slider; its
// menu and « Durée… » window in the glass's colours, the window out of the band.
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { EditorContext } from '../store/context';
import { animStore, frameIds } from '../test/anim';
import { FakeEngine } from '../test/fake-engine';
import { Strip } from './Strip';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function mount(n: number, o: { folded?: boolean; narrow?: boolean } = {}) {
  const store = animStore(n);
  const engine = new FakeEngine();
  store.getState().set({ engine });
  render(
    <EditorContext value={store}>
      <Strip folded={o.folded ?? false} narrow={o.narrow ?? false} />
    </EditorContext>,
  );
  const f = frameIds(store.getState().history.present.doc);
  const cell = (i: number) => screen.getByRole('button', { name: new RegExp(`^Image ${i}, `) });
  const strip = screen.getByRole('region', { name: 'Frise des images' });
  return { store, engine, f, cell, strip, doc: () => store.getState().history.present.doc };
}

const press = (el: HTMLElement, shiftKey = false) => {
  fireEvent.pointerDown(el, { button: 0, shiftKey, pointerId: 1 });
  fireEvent.pointerUp(el, { pointerId: 1 });
};

describe('choosing frames', () => {
  test('the counter, the thumbnails with their number and delay, the current one', () => {
    const { cell, strip } = mount(5);
    expect(within(strip).getByText('1 / 5')).toBeTruthy();
    expect(cell(3).textContent).toContain('3');
    expect(cell(3).textContent).toContain('100');
    expect(cell(1).getAttribute('aria-current')).toBe('true');
  });

  test('a click: the current frame; Maj + click: the span from it, its words', () => {
    const { cell, strip } = mount(24);
    press(cell(8));
    expect(within(strip).getByText('8 / 24')).toBeTruthy();
    expect(within(strip).getByText('Image 8')).toBeTruthy();
    press(cell(20), true);
    expect(within(strip).getByText('8 → 20')).toBeTruthy();
    expect(cell(8).getAttribute('aria-current')).toBe('true');
    expect(strip.querySelectorAll('.draw-frame.is-on')).toHaveLength(13);
    expect(within(strip).getByText('100 ms · 2,4 s')).toBeTruthy();
  });

  test('the « ⋯ »: labelled with the selection, « Tout », an action on it', () => {
    const { cell, strip, doc } = mount(6);
    press(cell(2));
    press(cell(4), true);
    fireEvent.click(within(strip).getByRole('button', { name: 'Actions sur la sélection' }));
    const menu = screen.getByRole('menu', { name: 'Actions sur la sélection' });
    expect(within(menu).getByText('Images 2 → 4')).toBeTruthy();
    expect(within(menu).getByRole('menuitem', { name: /Supprimer les images 2 → 4/ })).toBeTruthy();
    fireEvent.click(within(menu).getByRole('menuitem', { name: /Dupliquer les images 2 → 4/ }));
    expect(doc().timeline?.frames).toHaveLength(9);
    expect(within(strip).getByText('5 → 7')).toBeTruthy();
    fireEvent.click(within(strip).getByRole('button', { name: 'Actions sur la sélection' }));
    fireEvent.click(screen.getByRole('menuitem', { name: /^Tout/ }));
    expect(within(strip).getByText('1 → 9')).toBeTruthy();
    fireEvent.click(within(strip).getByRole('button', { name: 'Actions sur la sélection' }));
    const all = screen.getByRole('menu', { name: 'Actions sur la sélection' });
    expect(
      within(all)
        .getByRole('menuitem', { name: /Supprimer les images 1 → 9/ })
        .getAttribute('aria-disabled'),
    ).toBe('true');
  });

  test('« Durée… »: one delay for the selection, in a window of the glass out of the strip', () => {
    const { strip, doc } = mount(3);
    fireEvent.click(within(strip).getByRole('button', { name: 'Actions sur la sélection' }));
    expect(screen.getByRole('menu', { name: 'Actions sur la sélection' }).closest('.glass-tone')).not.toBeNull();
    fireEvent.click(screen.getByRole('menuitem', { name: /Durée/ }));
    const window = screen.getByRole('dialog', { name: 'Durée de l’image 1' });
    // the strip's backdrop filter would hold a fixed window inside the band
    expect(strip.contains(window)).toBe(false);
    expect(window.classList).toContain('glass-tone');
    fireEvent.change(within(window).getByRole('textbox'), { target: { value: '250' } });
    fireEvent.click(within(window).getByRole('button', { name: 'Appliquer' }));
    expect(doc().timeline?.frames.map(f => f.ms)).toEqual([250, 100, 100]);
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('the playback', () => {
  test('each frame its delay, looping; the selection stays', () => {
    vi.useFakeTimers();
    const { store, strip, f, cell } = mount(3);
    press(cell(2));
    press(cell(3), true);
    fireEvent.click(within(strip).getByRole('button', { name: 'Lire (Entrée)' }));
    expect(within(strip).getByRole('button', { name: 'Pause (Entrée)' })).toBeTruthy();
    act(() => void vi.advanceTimersByTime(100));
    expect(store.getState().frame).toBe(f[2]);
    act(() => void vi.advanceTimersByTime(100));
    expect(store.getState().frame).toBe(f[0]);
    press(cell(2)); // while playing: the playhead only
    expect(store.getState().frameKeys).toEqual({ a: f[1], b: f[2] });
    fireEvent.click(within(strip).getByRole('button', { name: 'Pause (Entrée)' }));
    act(() => void vi.advanceTimersByTime(500));
    expect(store.getState().frame).toBe(f[1]);
  });

  test('the onion skin: the engine’s, off while playing', () => {
    const { strip, engine } = mount(3);
    expect(engine.onions.at(-1)).toBe(false);
    fireEvent.click(within(strip).getByRole('button', { name: 'Pelure d’oignon' }));
    expect(engine.onions.at(-1)).toBe(true);
    fireEvent.click(within(strip).getByRole('button', { name: 'Lire (Entrée)' }));
    expect(engine.onions.at(-1)).toBe(false);
  });

  test('the onion skin button: its name and its tooltip in French', () => {
    const { strip } = mount(3);
    const button = within(strip).getByRole('button', { name: 'Pelure d’oignon' });
    expect(button.getAttribute('data-tip')).toBe('Pelure d’oignon : voir l’image d’avant en transparence');
  });

  test('one frame: no playing', () => {
    const { strip } = mount(1);
    expect(within(strip).getByRole('button', { name: 'Lire (Entrée)' }).hasAttribute('disabled')).toBe(true);
  });
});

describe('folded', () => {
  test('a low panel: the slider instead of the thumbnails', () => {
    const { strip, store, f } = mount(5, { folded: true });
    expect(strip.querySelector('.draw-frame')).toBeNull();
    fireEvent.change(within(strip).getByRole('slider', { name: 'Image' }), { target: { value: '3' } });
    expect(store.getState().frame).toBe(f[3]);
  });

  test('narrow: no words of the selection', () => {
    const { strip } = mount(5, { narrow: true });
    expect(strip.querySelector('.draw-strip-info')).toBeNull();
  });
});
