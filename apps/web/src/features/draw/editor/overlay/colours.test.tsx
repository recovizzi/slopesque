// @vitest-environment happy-dom
// The colour bar: its swatches (a pick recolours the chosen layers by the rule, one step; the recent colours; the
// code; the eyedropper told which colour it takes), X and D, and the advanced colour (its effects set, kept, taken off).
import { FULL_PROFILE, QUICK_SWATCHES, type DrawDocument, type ShapeLayer } from '@slopesque/draw';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { EditorContext } from '../store/context';
import type { EditorStore } from '../store/store';
import { storeOf, withRects } from '../test/docs';

import { ColourBar } from './ColourBar';

afterEach(cleanup);

function mount(doc: DrawDocument = withRects(2), chosen = 1, editorKey = () => {}, profile = FULL_PROFILE) {
  const store = storeOf(doc, profile);
  store.getState().select(doc.layers.slice(0, chosen).map(l => l.id));
  render(
    <EditorContext value={store}>
      <div onKeyDown={editorKey}>
        <ColourBar />
      </div>
    </EditorContext>,
  );
  const present = () => store.getState().history.present.doc;
  return { store, present, shape: (i = 0) => present().layers[i] as ShapeLayer };
}

const open = (name: 'Couleur principale' | 'Couleur secondaire') => {
  fireEvent.click(screen.getByRole('button', { name }));
  return screen.getByRole('dialog', { name });
};
const close = () => fireEvent.keyDown(document.body, { key: 'Escape' });
const steps = (store: EditorStore) => store.getState().history.past.length;

describe('the swatches', () => {
  test('16 quick colours; a pick sets the primary and recolours the chosen shape’s inside, one step', () => {
    const { store, present, shape } = mount();
    const before = present();
    const pop = open('Couleur principale');
    const chips = within(pop).getAllByRole('button', { name: /^#/ });
    expect(chips).toHaveLength(16);
    fireEvent.click(chips[4]);
    fireEvent.click(chips[11]);
    close();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(present().palette.primary).toBe(QUICK_SWATCHES[11]);
    expect(shape(0).fill).toBe(QUICK_SWATCHES[11]);
    expect(shape(0).stroke?.paint).toBe(before.layers[0].kind === 'shape' && before.layers[0].stroke?.paint);
    expect(shape(1)).toBe(before.layers[1]);
    expect(steps(store)).toBe(1);
    store.getState().undo();
    expect(present()).toBe(before);
  });

  test('the secondary recolours the outline; the colour joins the recent ones when the swatches close', () => {
    const { present, shape } = mount();
    const pop = open('Couleur secondaire');
    expect(within(pop).queryByText('Dernières')).toBeNull();
    fireEvent.click(within(pop).getByRole('button', { name: '#e5484d' }));
    close();
    expect(shape(0).stroke?.paint).toBe('#e5484dff');
    expect(shape(0).fill).not.toBe('#e5484dff');
    expect(present().palette.recent).toEqual(['#e5484dff']);
    const again = open('Couleur secondaire');
    expect(within(again).getByText('Dernières')).toBeTruthy();
    expect(within(again).getAllByRole('button', { name: '#e5484d', pressed: true })).toHaveLength(2);
  });

  test('Escape on the bar closes the swatches only (the editor never gets it to let go of the layers)', () => {
    const editorKey = vi.fn();
    mount(withRects(2), 1, editorKey);
    open('Couleur principale');
    fireEvent.keyDown(screen.getByRole('button', { name: 'Couleur principale' }), { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(editorKey).not.toHaveBeenCalled();
    fireEvent.keyDown(screen.getByRole('button', { name: 'Couleur principale' }), { key: 'Escape' });
    expect(editorKey).toHaveBeenCalledTimes(1);
  });

  test('a code typed is taken as soon as it is whole', () => {
    const { present, shape } = mount();
    const pop = open('Couleur principale');
    fireEvent.change(within(pop).getByRole('textbox', { name: 'Code hexa' }), { target: { value: '#2c9ad6' } });
    expect(present().palette.primary).toBe('#2c9ad6ff');
    expect(shape(0).fill).toBe('#2c9ad6ff');
  });

  test('the eyedropper (when the profile has it) becomes the tool, told which colour it takes', () => {
    const { store } = mount();
    const pop = open('Couleur secondaire');
    fireEvent.click(within(pop).getByRole('button', { name: 'Pipette (I)' }));
    expect(store.getState().tool).toBe('eyedropper');
    expect(store.getState().options.eyedropper).toEqual({ role: 'secondary' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  test('no eyedropper without its tool', () => {
    mount(withRects(2), 1, () => {}, { ...FULL_PROFILE, tools: FULL_PROFILE.tools.filter(t => t !== 'eyedropper') });
    expect(within(open('Couleur principale')).queryByRole('button', { name: 'Pipette (I)' })).toBeNull();
  });
});

describe('X and D', () => {
  test('X swaps the colours and crosses the squares, again on the next swap (an undo too)', () => {
    const { store, present } = mount();
    const { primary, secondary } = present().palette;
    const swap = screen.getByRole('button', { name: 'Échanger les couleurs (X)' });
    const pair = () => screen.getByRole('button', { name: 'Couleur principale' }).parentElement!;
    fireEvent.click(swap);
    expect(present().palette).toMatchObject({ primary: secondary, secondary: primary });
    expect(pair().className).toContain('is-crossed-a');
    act(() => store.getState().undo());
    expect(pair().className).toContain('is-crossed-b');
  });

  test('D: black and white, pressed, then the colours before', () => {
    const { present } = mount();
    const { primary, secondary } = present().palette;
    fireEvent.click(screen.getByRole('button', { name: 'Noir et blanc (D)' }));
    expect(present().palette).toMatchObject({ primary: '#000000ff', secondary: '#ffffffff' });
    const back = screen.getByRole('button', { name: 'Reprendre les couleurs d’avant (D)' });
    expect(back.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(back);
    expect(present().palette).toMatchObject({ primary, secondary, before: null });
    expect(screen.getByRole('button', { name: 'Noir et blanc (D)' }).getAttribute('aria-pressed')).toBe('false');
  });
});

describe('the advanced colour', () => {
  const advanced = (name: 'Couleur principale' | 'Couleur secondaire') => {
    fireEvent.doubleClick(screen.getByRole('button', { name }));
    return screen.getByRole('dialog', { name });
  };

  test('a shadow set on the chosen layer, one step; reopened with its values; taken off', () => {
    const { store, present } = mount();
    const before = present();
    let win = advanced('Couleur principale');
    expect(within(win).getByRole('checkbox', { name: 'Ombre' })).toHaveProperty('checked', false);
    fireEvent.click(within(win).getByRole('checkbox', { name: 'Ombre' }));
    fireEvent.change(within(win).getByRole('slider', { name: 'Flou' }), { target: { value: '20' } });
    fireEvent.click(within(win).getByRole('button', { name: 'Appliquer' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(present().layers[0].effects).toEqual([{ kind: 'shadow', dx: 4, dy: 6, blur: 20, colour: '#00000066' }]);
    expect(present().layers[1]).toBe(before.layers[1]);
    expect(steps(store)).toBe(1);

    win = advanced('Couleur principale');
    expect(within(win).getByRole('checkbox', { name: 'Ombre' })).toHaveProperty('checked', true);
    expect(within(win).getByRole('slider', { name: 'Flou' })).toHaveProperty('value', '20');
    fireEvent.click(within(win).getByRole('checkbox', { name: 'Ombre' }));
    fireEvent.click(within(win).getByRole('button', { name: 'Appliquer' }));
    expect(present().layers[0].effects).toEqual([]);
  });

  test('a gradient from the primary to the secondary, and the colour with its opacity', () => {
    const { present } = mount();
    const win = advanced('Couleur secondaire');
    fireEvent.change(within(win).getByRole('textbox', { name: 'Code hexa' }), { target: { value: '#11223380' } });
    fireEvent.click(within(win).getByRole('checkbox', { name: 'Dégradé' }));
    fireEvent.click(within(win).getByRole('button', { name: 'Radial' }));
    fireEvent.click(within(win).getByRole('button', { name: 'Appliquer' }));
    const doc = present();
    expect(doc.palette.secondary).toBe('#11223380');
    expect(doc.palette.recent[0]).toBe('#11223380');
    expect(doc.layers[0].effects).toEqual([
      { kind: 'gradient', from: doc.palette.primary, to: '#11223380', angle: 90, radial: true },
    ]);
  });

  test('a glass and a grain set together, one step; the preview blurs the checkerboard, shows the grain; reopened', () => {
    const { store, present } = mount();
    let win = advanced('Couleur principale');
    fireEvent.click(within(win).getByRole('checkbox', { name: 'Vitré' }));
    fireEvent.change(within(win).getByRole('slider', { name: 'Force' }), { target: { value: '16' } });
    fireEvent.click(within(win).getByRole('checkbox', { name: 'Grain' }));
    fireEvent.change(within(win).getByRole('slider', { name: 'Intensité' }), { target: { value: '50' } });
    fireEvent.change(within(win).getByRole('slider', { name: 'Taille' }), { target: { value: '3' } });
    const sample = within(win).getByRole('img', { name: 'Aperçu' }).firstElementChild as HTMLElement;
    expect(sample.style.getPropertyValue('--draw-sample-backdrop')).toBe('blur(16px)');
    expect(sample.querySelector('canvas.draw-advanced-grain')).toBeTruthy();
    fireEvent.click(within(win).getByRole('button', { name: 'Appliquer' }));
    expect(present().layers[0].effects).toEqual([
      { kind: 'glass', blur: 16 },
      { kind: 'grain', amount: 0.5, size: 3 },
    ]);
    expect(steps(store)).toBe(1);
    win = advanced('Couleur principale');
    expect(within(win).getByRole('checkbox', { name: 'Vitré' })).toHaveProperty('checked', true);
    expect(within(win).getByRole('slider', { name: 'Force' })).toHaveProperty('value', '16');
    expect(within(win).getByRole('slider', { name: 'Taille' })).toHaveProperty('value', '3');
  });

  test('Annuler changes nothing; without a chosen layer the effects wait', () => {
    const { present } = mount(withRects(1), 0);
    const before = present();
    const win = advanced('Couleur principale');
    expect(within(win).getByText(/aucun calque choisi/)).toBeTruthy();
    for (const name of ['Ombre', 'Dégradé', 'Flou', 'Vitré', 'Grain'])
      expect(within(win).getByRole('checkbox', { name })).toHaveProperty('disabled', true);
    fireEvent.click(within(win).getByRole('button', { name: 'Annuler' }));
    expect(present()).toBe(before);
  });
});
