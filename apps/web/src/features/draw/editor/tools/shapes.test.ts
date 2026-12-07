// The Formes tool: the picker's order, the new kinds drawn by dragging (Maj keeps a heart's proportions, a bubble takes
// the corner option), the look of the tool.
import { FULL_PROFILE } from '@slopesque/draw';
import { describe, expect, test } from 'vitest';
import { blank, withRects } from '../test/docs';
import { bench } from '../test/tools';
import { SHAPES, shapesTool } from './shapes';

describe('the shapes tool', () => {
  test('the picker lists the kinds in the specified order', () => {
    expect(SHAPES.map(s => s.shape)).toEqual([
      'rect',
      'ellipse',
      'triangle',
      'polygon',
      'star',
      'heart',
      'bubble',
      'line',
      'arrow',
    ]);
  });

  test('choosing the heart draws « Cœur 1 », square with Maj, and the tool’s look follows', () => {
    const t = bench(shapesTool, blank());
    t.store.getState().setOptions('shapes', { shape: 'heart' });
    t.drag(
      [
        { x: 10, y: 10 },
        { x: 70, y: 40 },
      ],
      { shift: true },
    );
    const [layer] = t.doc().layers;
    expect(layer).toMatchObject({ kind: 'shape', shape: 'heart', name: 'Cœur 1', w: 60, h: 60 });
    expect(shapesTool.look?.({ ...shapesTool.defaults, shape: 'heart' })).toMatchObject({
      icon: 'shapeHeart',
      label: 'Formes : Cœur',
    });
  });

  test('a triangle and a bubble (its corners from the option) are named in turn', () => {
    const t = bench(shapesTool, blank());
    t.store.getState().setOptions('shapes', { shape: 'triangle' });
    t.drag([
      { x: 0, y: 0 },
      { x: 40, y: 30 },
    ]);
    t.store.getState().setOptions('shapes', { shape: 'bubble', corner: 12 });
    t.drag([
      { x: 0, y: 0 },
      { x: 80, y: 50 },
    ]);
    expect(t.doc().layers.map(l => l.name)).toEqual(['Triangle 1', 'Bulle 1']);
    expect(t.doc().layers[1]).toMatchObject({ shape: 'bubble', corner: 12, w: 80, h: 50 });
  });

  test('past the layers’ limit, no shape is drawn and the notice says so', () => {
    const t = bench(shapesTool, withRects(FULL_PROFILE.limits.layers));
    t.drag([
      { x: 0, y: 0 },
      { x: 50, y: 50 },
    ]);
    expect(t.doc().layers).toHaveLength(FULL_PROFILE.limits.layers);
    expect(t.store.getState().notice).toMatchObject({ adding: 'shape' });
  });
});
