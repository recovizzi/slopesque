// @vitest-environment happy-dom
// The window « Faire évoluer » (spec « Évolution : faire évoluer un calque », scenarios « Plusieurs calques, une durée
// chacun », « Image par image »): 1 s the first time, then the last length asked; the unit switched; what the length
// covers and adds at the end of the strip; a still project; the timeline full; cancelled, nothing done.
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { framesOf } from '@slopesque/draw';
import { describe, expect, test } from 'vitest';
import { EditorContext } from '../store/context';
import { levelDoc } from '../store/levels';
import { animatedDoc } from '../test/anim';
import { plus, storeOf, withRects } from '../test/docs';
import { smallRects } from '../test/levels';
import { EvolveWindow } from './EvolveWindow';
import { evolve } from './start';

/** A store on `doc` with the window mounted, the playhead on frame index `at` (an animation). */
function mount(doc = plus(animatedDoc(10), withRects(1).layers[0]), at = 3) {
  const store = storeOf(doc);
  const frame = doc.timeline ? framesOf(doc)[at].id : null;
  if (frame) store.getState().set({ frame, frameKeys: { a: frame, b: frame } });
  render(
    <EditorContext value={store}>
      <EvolveWindow />
    </EditorContext>,
  );
  const id = doc.layers[doc.layers.length - 1].id;
  const open = () => {
    act(() => void evolve(store, [id]));
    return within(screen.getByRole('dialog', { name: 'Faire évoluer' }));
  };
  return { store, id, open };
}
const field = (w: ReturnType<typeof within>) =>
  w.getByRole('textbox', { name: /^Durée de l’évolution/ }) as HTMLInputElement;

describe('the window « Faire évoluer »', () => {
  test('1 s at the frame’s rate, from the current frame: the frames covered, those added at the end', () => {
    const { open } = mount();
    const w = open();
    expect(w.getByText('L’évolution part de l’image 4.')).toBeTruthy();
    expect(field(w).value).toBe('1');
    expect(w.getByText('10 images/s')).toBeTruthy();
    expect(w.getByText('Images 4 → 13 : 3 images ajoutées à la fin de la frise')).toBeTruthy();
    fireEvent.click(w.getByRole('button', { name: 'Unité : s — passer en images' }));
    expect(field(w).value).toBe('10');
    fireEvent.change(field(w), { target: { value: '5' } });
    expect(w.getByText('Images 4 → 8')).toBeTruthy();
    fireEvent.change(field(w), { target: { value: '1' } });
    expect(w.getByRole('button', { name: 'Faire évoluer' }).hasAttribute('disabled')).toBe(true);
  });

  test('cancelled: nothing done; answered: the next window opens on that length, in its unit', () => {
    const { store, id, open } = mount();
    let w = open();
    fireEvent.click(w.getByRole('button', { name: 'Annuler' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(store.getState().history.past).toHaveLength(0);
    w = open();
    fireEvent.click(w.getByRole('button', { name: 'Unité : s — passer en images' }));
    fireEvent.change(field(w), { target: { value: '4' } });
    fireEvent.click(w.getByRole('button', { name: 'Faire évoluer' }));
    expect(levelDoc(store.getState()).layers.find(l => l.id === id)!.motion).toBeTruthy();
    expect(store.getState().lastLength).toEqual({ value: 4, unit: 'frames' });
    act(() => store.getState().undo());
    w = open();
    expect(field(w).value).toBe('4');
    expect(w.getByRole('button', { name: 'Unité : images — passer en s' })).toBeTruthy();
  });

  test('a still project: it becomes an animation of the length asked', () => {
    const still = smallRects(1);
    const { store, open } = mount(still);
    const w = open();
    expect(w.getByText('Le dessin devient une animation.')).toBeTruthy();
    expect(w.getByText('Images 1 → 10 : le dessin devient une animation')).toBeTruthy();
    fireEvent.change(field(w), { target: { value: '1,5' } });
    fireEvent.click(w.getByRole('button', { name: 'Faire évoluer' }));
    expect(framesOf(levelDoc(store.getState()))).toHaveLength(15);
  });

  test('the timeline nearly full: it opens on what fits; full, it says so', () => {
    const near = plus(animatedDoc(149), withRects(1).layers[0]);
    let w = mount(near, 148).open();
    expect(field(w).value).toBe('2');
    expect(w.getByRole('button', { name: 'Unité : images — passer en s' })).toBeTruthy();
    fireEvent.click(w.getByRole('button', { name: 'Annuler' }));
    const full = plus(animatedDoc(150), withRects(1).layers[0]);
    w = mount(full, 149).open();
    expect(w.getByText('Aucune image de plus ne tient dans la frise')).toBeTruthy();
    expect(w.getAllByRole('button', { name: 'Faire évoluer' })[0].hasAttribute('disabled')).toBe(true);
  });
});
