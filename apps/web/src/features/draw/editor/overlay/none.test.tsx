// @vitest-environment happy-dom
// « Aucune » (spec « Couleurs principale et secondaire »): its swatch left of the eyedropper, chosen for the primary
// and for the secondary (the chosen shape loses its inside, its outline), the bar's squares crossed, the tools that
// need an ink, and the eyedropper taking a transparent pixel as « Aucune ».
import { BLACK, type ShapeLayer } from '@slopesque/draw';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import { EditorContext } from '../store/context';
import { blank, storeOf, withRects } from '../test/docs';
import { bench } from '../test/tools';
import { brushTool } from '../tools/brush';
import { bucketTool } from '../tools/bucket';
import { eyedropperTool } from '../tools/eyedropper';
import { ColourBar } from './ColourBar';

afterEach(cleanup);

function mount() {
  const doc = withRects(1);
  const store = storeOf(doc);
  store.getState().select([doc.layers[0].id]);
  render(
    <EditorContext value={store}>
      <ColourBar />
    </EditorContext>,
  );
  const present = () => store.getState().history.present.doc;
  return { store, present, shape: () => present().layers[0] as ShapeLayer };
}
const open = (name: 'Couleur principale' | 'Couleur secondaire') => {
  fireEvent.click(screen.getByRole('button', { name }));
  return screen.getByRole('dialog', { name });
};
const NONE = { name: 'Aucune (transparente)' };

describe('the « Aucune » swatch', () => {
  test('sits just left of the eyedropper at the top right of the swatches', () => {
    mount();
    const pop = open('Couleur principale');
    const head = pop.querySelector('.draw-swatches-head')!;
    const buttons = within(head as HTMLElement).getAllByRole('button');
    const names = buttons.map(b => b.getAttribute('aria-label'));
    expect(names).toEqual(['Aucune (transparente)', 'Pipette (I)', 'Couleur avancée']);
    expect(buttons[0].getAttribute('aria-pressed')).toBe('false');
  });

  test('chosen for the primary: the shape has no inside, the swatch is pressed, the square is crossed', () => {
    const { present, shape } = mount();
    const pop = open('Couleur principale');
    fireEvent.click(within(pop).getByRole('button', NONE));
    expect(present().palette.primary).toBeNull();
    expect(shape().fill).toBeNull();
    expect(shape().stroke).not.toBeNull();
    expect(within(pop).getByRole('button', NONE).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: 'Couleur principale' }).className).toContain('is-none');
    expect(screen.getByRole('button', { name: 'Couleur secondaire' }).className).not.toContain('is-none');
    expect(present().palette.recent).toEqual([]);
  });

  test('chosen for the secondary: no outline; both at once are allowed', () => {
    const { present, shape } = mount();
    fireEvent.click(within(open('Couleur secondaire')).getByRole('button', NONE));
    expect(shape().stroke).toBeNull();
    fireEvent.keyDown(window, { key: 'Escape' });
    fireEvent.click(within(open('Couleur principale')).getByRole('button', NONE));
    expect(present().palette).toMatchObject({ primary: null, secondary: null });
    expect(shape()).toMatchObject({ fill: null, stroke: null });
  });
});

describe('the tools with « Aucune »', () => {
  test('the brush takes the other colour, black when both are none', () => {
    const b = bench(brushTool, blank());
    b.store.getState().apply({ ...b.doc(), palette: { ...b.doc().palette, primary: null } });
    b.drag([
      { x: 10, y: 10 },
      { x: 60, y: 30 },
      { x: 100, y: 10 },
    ]);
    const stroke = (b.doc().layers[0] as { strokes: { colour: string }[] }).strokes[0];
    expect(stroke.colour).toBe(b.doc().palette.secondary);
    b.store.getState().apply({ ...b.doc(), palette: { ...b.doc().palette, secondary: null } });
    b.drag([
      { x: 10, y: 50 },
      { x: 60, y: 70 },
      { x: 100, y: 50 },
    ]);
    const last = (b.doc().layers[0] as { strokes: { colour: string }[] }).strokes[1];
    expect(last.colour).toBe(BLACK);
  });

  test('the bucket with none empties the inside it touches', () => {
    const b = bench(bucketTool, withRects(1));
    b.store.getState().apply({ ...b.doc(), palette: { ...b.doc().palette, primary: null } });
    b.drag([{ x: 100, y: 100 }]);
    expect(b.doc().layers[0]).toMatchObject({ fill: null });
  });

  test('the eyedropper takes a transparent pixel as « Aucune »', () => {
    const b = bench(eyedropperTool, blank(), { sample: () => '#12345600' });
    b.drag([{ x: 1, y: 1 }]);
    expect(b.doc().palette.primary).toBeNull();
    expect(b.doc().palette.recent).toEqual([]);
  });
});
