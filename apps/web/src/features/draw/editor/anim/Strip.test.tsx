// @vitest-environment happy-dom
// The frame strip: only in an animated document; a click, Maj + click, « Tout »; the « ⋯ » acting on the selection;
// the playback (fake timers) leaving the selection alone; the onion skin given to the engine; folded to a slider; its
// menu and « Durée… » window in the glass's colours, the window out of the band; the keyboard once it has the focus.
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { EditorContext } from '../store/context';
import { animStore, frameIds } from '../test/anim';
import { FakeEngine } from '../test/fake-engine';
import { Strip } from './Strip';

afterEach(() => {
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

  test('the « ⋯ »: labelled with the scope’s frames, an action on them, no « Tout »', () => {
    const { cell, strip, doc } = mount(6);
    press(cell(2));
    press(cell(4), true);
    fireEvent.click(within(strip).getByRole('button', { name: 'Actions sur les images' }));
    const menu = screen.getByRole('menu', { name: 'Actions sur les images' });
    expect(within(menu).getByText('Images 2 → 4')).toBeTruthy();
    expect(within(menu).getByRole('menuitem', { name: /Supprimer les images 2 → 4/ })).toBeTruthy();
    expect(within(menu).queryByRole('menuitem', { name: /^Tout\b/ })).toBeNull();
    fireEvent.click(within(menu).getByRole('menuitem', { name: /Dupliquer les images 2 → 4/ }));
    expect(doc().timeline?.frames).toHaveLength(9);
    expect(within(strip).getByText('5 → 7')).toBeTruthy();
  });

  test('the « ⋯ » in sections: Appliquer à; Images 2 → 4 (Ajouter, Dupliquer, Durée, Garder, Supprimer); Ordre', () => {
    const { cell, strip } = mount(6);
    press(cell(2));
    press(cell(4), true);
    fireEvent.click(within(strip).getByRole('button', { name: 'Actions sur les images' }));
    const menu = screen.getByRole('menu', { name: 'Actions sur les images' });
    const sections = [...menu.querySelectorAll<HTMLElement>('.menu-section')];
    expect(sections.map(e => e.querySelector('.menu-section-title')?.textContent)).toEqual([
      'Appliquer à',
      'Images 2 → 4',
      'Ordre',
    ]);
    const items = (e: HTMLElement) => [...e.querySelectorAll('[role^="menuitem"]')].map(b => b.textContent ?? '');
    expect(items(sections[0])).toEqual(['Image', 'Sélection', 'Toutes']); // the scope heads it
    expect(items(sections[1]).map(t => t.split(' ')[0])).toEqual([
      'Ajouter',
      'Dupliquer',
      'Durée…',
      'Garder',
      'Supprimer',
    ]);
    expect(items(sections[2]).map(t => t.split(' ')[0])).toEqual(['Inverser', 'Aller-retour', 'Une']);
  });

  test('the scope in the « ⋯ »: Sélection at the opening; Image and Toutes label and aim the actions', () => {
    const { cell, strip, store, f } = mount(8);
    press(cell(2));
    press(cell(5), true);
    const open = () => {
      fireEvent.click(within(strip).getByRole('button', { name: 'Actions sur les images' }));
      return within(screen.getByRole('menu', { name: 'Actions sur les images' }));
    };
    let menu = open();
    expect(menu.getByRole('menuitemradio', { name: 'Sélection' }).getAttribute('aria-checked')).toBe('true');
    fireEvent.click(menu.getByRole('menuitemradio', { name: 'Image' }));
    expect(store.getState().scope).toBe('frame');
    expect(menu.getByRole('menuitem', { name: /Supprimer l’image 2/ })).toBeTruthy();
    fireEvent.click(menu.getByRole('menuitemradio', { name: 'Toutes' }));
    expect(menu.getByRole('menuitem', { name: /Supprimer les images 1 → 8/ })).toBeTruthy();
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });
    menu = open();
    expect(menu.getByRole('menuitemradio', { name: 'Toutes' }).getAttribute('aria-checked')).toBe('true');
    expect(store.getState().frameKeys).toEqual({ a: f[1], b: f[4] }); // the selection itself is untouched
  });

  test('« Durée… »: one delay for the selection, in a window of the glass out of the strip', () => {
    const { strip, doc } = mount(3);
    fireEvent.click(within(strip).getByRole('button', { name: 'Actions sur les images' }));
    expect(screen.getByRole('menu', { name: 'Actions sur les images' }).closest('.glass-tone')).not.toBeNull();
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

describe('the scope at any width', () => {
  test.each([
    ['wide', {}],
    ['narrow', { narrow: true }],
    ['folded', { folded: true }],
  ])('%s: never in the strip; « Appliquer à » heads the « ⋯ »; the badge and the tip when not Sélection', (_n, o) => {
    const { strip, store } = mount(5, o);
    expect(within(strip).queryByRole('group')).toBeNull();
    expect(strip.querySelector('.draw-scope-badge')).toBeNull();
    const more = within(strip).getByRole('button', { name: 'Actions sur les images' });
    expect(more.getAttribute('data-tip')).toBe('Actions sur les images');
    fireEvent.click(more);
    const menu = screen.getByRole('menu', { name: 'Actions sur les images' });
    const choice = within(menu).getByRole('group', { name: 'Appliquer à' });
    expect(menu.querySelector('[role="group"]')).toBe(choice); // the head of the menu
    expect(choice.querySelector('.seg-group.on-glass.in-menu')).not.toBeNull(); // a segmented control, its round gliding
    expect(
      within(choice)
        .getAllByRole('menuitemradio')
        .map(b => b.textContent),
    ).toEqual(['Image', 'Sélection', 'Toutes']);
    expect(within(choice).getByRole('menuitemradio', { name: 'Sélection' }).getAttribute('aria-checked')).toBe('true');
    fireEvent.click(within(choice).getByRole('menuitemradio', { name: 'Toutes' }));
    expect(store.getState().scope).toBe('all');
    expect(within(strip).getByRole('note', { name: 'Portée : Toutes' })).toBeTruthy();
    expect(more.getAttribute('data-tip')).toBe('Actions sur les images — portée : Toutes');
  });
});

describe('« Aussi sur »', () => {
  test('after « Durée… » on one frame: the chip, « la sélection (2 → 4) » then « toutes », the frames circled, their number', () => {
    const { cell, strip, store, doc } = mount(6);
    press(cell(2));
    press(cell(4), true);
    fireEvent.click(within(strip).getByRole('button', { name: 'Actions sur les images' }));
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Image' })); // the scope, at the head of the « ⋯ »
    fireEvent.click(screen.getByRole('menuitem', { name: /Durée/ }));
    const window = screen.getByRole('dialog');
    fireEvent.change(within(window).getByRole('textbox'), { target: { value: '300' } });
    fireEvent.click(within(window).getByRole('button', { name: 'Appliquer' }));
    const chip = within(strip).getByRole('group', { name: 'Aussi sur' });
    expect(chip.textContent).toContain('Aussi sur :');
    fireEvent.click(within(chip).getByRole('button', { name: 'la sélection (2 → 4)' }));
    expect(doc().timeline?.frames.map(x => x.ms)).toEqual([100, 300, 300, 300, 100, 100]);
    expect(strip.querySelectorAll('.draw-frame.is-flash')).toHaveLength(2);
    expect(within(strip).getByRole('status').textContent).toBe('2 images');
    fireEvent.click(within(strip).getByRole('button', { name: 'toutes' }));
    expect(doc().timeline?.frames.every(x => x.ms === 300)).toBe(true);
    expect(within(strip).queryByRole('group', { name: 'Aussi sur' })).toBeNull();
    act(() => store.getState().undo()); // the last reapply only
    expect(doc().timeline?.frames.map(x => x.ms)).toEqual([100, 300, 300, 300, 100, 100]);
  });

  test('the ✕ closes it; narrow: « 2 → 4 · toutes · ✕ »', () => {
    const { cell, strip, store } = mount(6, { narrow: true });
    press(cell(2));
    press(cell(4), true);
    act(() => store.getState().set({ scope: 'frame' }));
    fireEvent.click(within(strip).getByRole('button', { name: 'Actions sur les images' }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Durée/ }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Appliquer' }));
    const chip = within(strip).getByRole('group', { name: 'Aussi sur' });
    expect(chip.textContent).not.toContain('Aussi sur :');
    expect(
      within(chip)
        .getAllByRole('button')
        .map(b => b.textContent || b.getAttribute('aria-label')),
    ).toEqual(['2 → 4', 'toutes', 'Fermer']);
    fireEvent.click(within(chip).getByRole('button', { name: 'Fermer' }));
    expect(within(strip).queryByRole('group', { name: 'Aussi sur' })).toBeNull();
  });
});

describe('the keyboard', () => {
  test('the current frame is the stop of Tab; ← / →, Début / Fin go there, the focus following; Maj extends', () => {
    const { cell, store, f } = mount(10);
    expect(cell(1).tabIndex).toBe(0);
    expect(cell(2).tabIndex).toBe(-1);
    press(cell(5));
    act(() => cell(5).focus());
    const key = (k: string, shiftKey = false) => fireEvent.keyDown(document.activeElement!, { key: k, shiftKey });
    for (let i = 0; i < 3; i++) expect(key('ArrowRight')).toBe(false); // prevented: the layers do not move
    expect(store.getState().frame).toBe(f[7]);
    expect(document.activeElement).toBe(cell(8));
    expect(cell(8).tabIndex).toBe(0);
    key('ArrowLeft');
    expect(store.getState().frame).toBe(f[6]);
    key('Home');
    expect(store.getState().frame).toBe(f[0]);
    key('ArrowLeft'); // stays at the first
    expect(store.getState().frame).toBe(f[0]);
    key('End');
    expect(store.getState().frame).toBe(f[9]);
    expect(document.activeElement).toBe(cell(10));
    key('Home');
    key('ArrowRight', true);
    key('ArrowRight', true);
    expect(store.getState().frame).toBe(f[0]);
    expect(store.getState().frameKeys).toEqual({ a: f[0], b: f[2] });
    expect(fireEvent.keyDown(cell(1), { key: 'b' })).toBe(true); // any other key: the editor's
  });
});
