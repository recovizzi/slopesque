// @vitest-environment happy-dom
// The window « Ajouter des images » of « Faire évoluer » without a strip's selection (spec « Évolution : faire évoluer
// un calque », scenarios « Plusieurs calques, une durée chacun », « Image par image »): from the current frame, 1 s at
// 10 per second the first time, then the last length and rate; what it covers, adds at the end and keeps; the rate of
// the frames added; « Garder ces images »; a still project; the timeline full.
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { framesOf } from '@slopesque/draw';
import { describe, expect, test } from 'vitest';
import { EditorContext } from '../store/context';
import { levelDoc } from '../store/levels';
import { animatedDoc, EVOLVE_WINDOW } from '../test/anim';
import { plus, storeOf, withRects } from '../test/docs';
import { smallRects } from '../test/levels';
import { AddFramesWindow } from './AddFramesWindow';
import { evolve } from './start';

/** A store on `doc` with the window mounted, the playhead on frame index `at` (an animation). */
function mount(doc = plus(animatedDoc(10), withRects(1).layers[0]), at = 3) {
  const store = storeOf(doc);
  const frame = doc.timeline ? framesOf(doc)[at].id : null;
  if (frame) store.getState().set({ frame, frameKeys: { a: frame, b: frame } });
  render(
    <EditorContext value={store}>
      <AddFramesWindow />
    </EditorContext>,
  );
  const id = doc.layers[doc.layers.length - 1].id;
  const open = () => {
    act(() => void evolve(store, [id]));
    return within(screen.getByRole('dialog', { name: EVOLVE_WINDOW }));
  };
  return { store, id, open };
}
type W = ReturnType<typeof within>;
const field = (w: W) => w.getByRole('textbox', { name: /^Durée de l’évolution/ }) as HTMLInputElement;
const pressed = (w: W, fps: number) =>
  w.getByRole('button', { name: `${fps} images par seconde` }).getAttribute('aria-pressed');
const ms = (store: ReturnType<typeof storeOf>) => framesOf(levelDoc(store.getState())).map(f => f.ms);

describe('« Ajouter des images » from the current frame', () => {
  test('1 s at 10 per second the first time: the frames covered, added at the end; « Ajouter » or « Faire évoluer »', () => {
    const { open } = mount();
    const w = open();
    expect(screen.getByRole('dialog', { name: 'Ajouter des images' })).toBeTruthy();
    expect(w.getByText('L’évolution part de l’image 4.')).toBeTruthy();
    expect(field(w).value).toBe('1');
    expect(pressed(w, 10)).toBe('true');
    expect(w.getByText('Images 4 → 13 : 3 images ajoutées à la fin de la frise')).toBeTruthy();
    expect(w.getByRole('button', { name: 'Ajouter' })).toBeTruthy();
    fireEvent.click(w.getByRole('button', { name: 'Unité : s — passer en images' }));
    expect(field(w).value).toBe('10');
    fireEvent.change(field(w), { target: { value: '5' } });
    expect(w.getByText('Images 4 → 8')).toBeTruthy();
    expect(w.getByRole('button', { name: 'Faire évoluer' })).toBeTruthy();
    // no frame added: the window's title says what it does
    expect(screen.getByRole('dialog', { name: 'Faire évoluer' })).toBeTruthy();
    fireEvent.change(field(w), { target: { value: '12' } });
    expect(screen.getByRole('dialog', { name: 'Ajouter des images' })).toBeTruthy();
  });

  test('25 per second: the frames added of 40 ms, the existing ones keeping theirs, and the window says so', () => {
    const { store, open } = mount();
    const w = open();
    fireEvent.click(w.getByRole('button', { name: '25 images par seconde' }));
    expect(
      w.getByText('Images 4 → 28 : 18 images ajoutées à la fin de la frise ; les images existantes gardent leur durée'),
    ).toBeTruthy();
    fireEvent.click(w.getByRole('button', { name: 'Ajouter' }));
    expect(ms(store)).toEqual([...Array(10).fill(100), ...Array(18).fill(40)]);
  });

  test('the next window opens on the last length and rate; « Garder ces images »: up to the end, nothing added', () => {
    const { store, id, open } = mount();
    let w = open();
    fireEvent.click(w.getByRole('button', { name: '15 images par seconde' }));
    fireEvent.change(field(w), { target: { value: '2' } });
    act(() => store.getState().set({ ask: null }));
    w = open();
    expect(field(w).value).toBe('2');
    expect(pressed(w, 15)).toBe('true');
    fireEvent.click(w.getByRole('button', { name: 'Garder ces images' }));
    const all = framesOf(levelDoc(store.getState())).map(f => f.id);
    expect(all).toHaveLength(10);
    const keys = levelDoc(store.getState())
      .layers.find(l => l.id === id)!
      .motion!.keys.map(k => k.frame);
    expect(keys).toEqual([all[3], all[9]]);
  });

  test('a still project: an animation of the length and rate asked; nothing to keep', () => {
    const { store, open } = mount(smallRects(1));
    const w = open();
    expect(w.getByText('Le dessin devient une animation.')).toBeTruthy();
    expect(w.getByText('Images 1 → 10 : le dessin devient une animation')).toBeTruthy();
    expect(w.getByRole('button', { name: 'Garder ces images' }).hasAttribute('disabled')).toBe(true);
    fireEvent.click(w.getByRole('button', { name: '25 images par seconde' }));
    fireEvent.click(w.getByRole('button', { name: 'Ajouter' }));
    expect(ms(store)).toEqual(Array(25).fill(40));
  });

  test('the timeline full, on its last frame: nothing fits, nothing to keep', () => {
    const { open } = mount(plus(animatedDoc(150), withRects(1).layers[0]), 149);
    const w = open();
    expect(w.getByText('Aucune image de plus ne tient dans la frise')).toBeTruthy();
    expect(w.getByRole('button', { name: 'Faire évoluer' }).hasAttribute('disabled')).toBe(true);
    const keep = w.getByRole('button', { name: 'Garder ces images' });
    expect(keep.hasAttribute('disabled')).toBe(true);
    expect(keep.getAttribute('title')).toBe('Aucune image après le Début');
  });
});
