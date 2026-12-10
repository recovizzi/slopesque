// The layers panel's words and choices: a row's detail, the count, a click on a row, the chosen layers moved one
// step, and what a layer's « ⋯ » offers for the chosen layers and the profile.
import { FULL_PROFILE, inkColour, makeImage, makeInk, makeShape, type DrawDocument } from '@slopesque/draw';
import { describe, expect, test } from 'vitest';
import { plus, withRects } from '../test/docs';
import { evolving } from '../test/levels';
import { chooseLayer, layerCount, layerDetail, layerMenu, stepLayers } from './model';

const order = (d: DrawDocument) => d.layers.map(l => l.name);

describe('the layers panel’s model', () => {
  test('a row says what its layer is', () => {
    const doc = withRects(1);
    expect(layerDetail(doc.layers[0], doc)).toBe('Forme');
    const ink = makeInk(doc, { x: 0, y: 0 });
    const twice = {
      ...ink,
      strokes: [1, 2].map(i => ({
        id: `s${i}`,
        pts: [0, 0, 1, 1],
        size: 4,
        colour: inkColour(doc.palette, 'primary'),
        smoothing: 0.5,
        thinning: 0,
      })),
    };
    const withInk = plus(doc, twice);
    expect(layerDetail(twice, withInk)).toBe('2 traits');
    expect(layerDetail({ ...twice, strokes: twice.strokes.slice(1) }, withInk)).toBe('1 trait');
  });

  test('the count, full at the limit', () => {
    expect(layerCount(withRects(7), 10)).toEqual({ text: '7/10', full: false });
    expect(layerCount(withRects(10), 10)).toEqual({ text: '10/10', full: true });
  });

  test('a click chooses one layer; Ctrl adds or takes away', () => {
    const order = ['a', 'b', 'c'];
    expect(chooseLayer(['a', 'b'], 'c', { add: false, range: false }, order)).toEqual(['c']);
    expect(chooseLayer(['a'], 'b', { add: true, range: false }, order)).toEqual(['a', 'b']);
    expect(chooseLayer(['a', 'b'], 'a', { add: true, range: false }, order)).toEqual(['b']);
  });

  test('Maj chooses the range from the last chosen layer, the anchor staying last', () => {
    const order = ['a', 'b', 'c', 'd', 'e'];
    const maj = { add: false, range: true };
    expect(chooseLayer(['b'], 'd', maj, order)).toEqual(['d', 'c', 'b']);
    expect(chooseLayer(['d'], 'b', maj, order)).toEqual(['b', 'c', 'd']);
    expect(chooseLayer(['b'], 'b', maj, order)).toEqual(['b']);
    expect(chooseLayer(['a', 'b'], 'd', maj, order)).toEqual(['d', 'c', 'b']); // the anchor: the last chosen
    expect(chooseLayer(['d', 'c', 'b'], 'e', maj, order)).toEqual(['e', 'd', 'c', 'b']); // from b: not a fresh range
    expect(chooseLayer([], 'c', maj, order)).toEqual(['c']); // nothing chosen yet
    expect(chooseLayer(['x'], 'c', maj, order)).toEqual(['c']); // an anchor out of the list
  });

  test('Ctrl + Maj adds the range to the chosen layers', () => {
    const order = ['a', 'b', 'c', 'd', 'e'];
    expect(chooseLayer(['a', 'b'], 'd', { add: true, range: true }, order)).toEqual(['a', 'd', 'c', 'b']);
    expect(chooseLayer(['e', 'b'], 'd', { add: true, range: true }, order)).toEqual(['e', 'd', 'c', 'b']);
  });
});

describe('moving the chosen layers one step', () => {
  const doc = withRects(4); // Rectangle 1 (bottom) … Rectangle 4 (top)
  const id = (n: number) => doc.layers[n - 1].id;

  test('one layer up and down; at an end it stays (the same document)', () => {
    expect(order(stepLayers(doc, [id(2)], 1))).toEqual(['Rectangle 1', 'Rectangle 3', 'Rectangle 2', 'Rectangle 4']);
    expect(order(stepLayers(doc, [id(2)], -1))).toEqual(['Rectangle 2', 'Rectangle 1', 'Rectangle 3', 'Rectangle 4']);
    expect(stepLayers(doc, [id(4)], 1)).toBe(doc);
    expect(stepLayers(doc, [id(1)], -1)).toBe(doc);
  });

  test('a block moves together; against the top, it stays together', () => {
    expect(order(stepLayers(doc, [id(1), id(2)], 1))).toEqual([
      'Rectangle 3',
      'Rectangle 1',
      'Rectangle 2',
      'Rectangle 4',
    ]);
    expect(stepLayers(doc, [id(3), id(4)], 1)).toBe(doc);
    expect(order(stepLayers(doc, [id(2), id(4)], 1))).toEqual([
      'Rectangle 1',
      'Rectangle 3',
      'Rectangle 2',
      'Rectangle 4',
    ]);
  });
});

describe('the « ⋯ » of a layer', () => {
  const doc = withRects(3);
  const [a, b, c] = doc.layers.map(l => l.id);

  test('on one layer: its name, Pixelliser, Renommer; Mixer and Combiner disabled, saying why', () => {
    const m = layerMenu(doc, [a], a, FULL_PROFILE);
    expect(m).toMatchObject({ ids: [a], head: 'Rectangle 1', rename: true, ratio: null, raise: true, lower: false });
    expect(m.mix).toEqual({
      label: 'Mixer les calques choisis',
      tip: '2 calques montrés au moins',
      reason: '2 calques montrés au moins',
    });
    expect(m.combine).toEqual({ reason: '2 calques montrés au moins' });
    expect(m.pixelise).toEqual({ reason: null });
  });

  test('on a row among several chosen: the chosen ones, bottom first, « Mixer en un vecteur », Combiner', () => {
    const m = layerMenu(doc, [c, a], c, FULL_PROFILE);
    expect(m).toMatchObject({ ids: [a, c], head: '2 calques', rename: false, pixelise: null });
    expect(m.mix).toEqual({
      label: 'Mixer en un vecteur',
      tip: 'Fait un seul vecteur des calques choisis',
      reason: null,
    });
    expect(m.combine).toEqual({ reason: null });
  });

  test('a row outside the chosen ones: that row alone', () => {
    expect(layerMenu(doc, [a, c], b, FULL_PROFILE).ids).toEqual([b]);
  });

  test('a picture: « Mixer en une image », its proportions, Combiner refused, no Pixelliser for a plain one', () => {
    const withPic = plus(
      { ...doc, assets: { p: { mime: 'image/png', w: 10, h: 10, bytes: 1 } } },
      makeImage(doc, { asset: 'p', w: 10, h: 10 }, { x: 50, y: 50 }),
    );
    const pic = withPic.layers[3].id;
    const m = layerMenu(withPic, [a, pic], pic, FULL_PROFILE);
    expect(m.mix?.label).toBe('Mixer en une image');
    expect(m.combine).toEqual({ reason: 'Vecteurs seulement' });
    const alone = layerMenu(withPic, [pic], pic, FULL_PROFILE);
    expect(alone.ratio).toEqual({ locked: true });
    expect(alone.pixelise).toBeNull();
  });

  test('an evolving layer and a text: « Mixer en une animation… », its tooltip saying the evolution is kept', () => {
    const e = evolving(10);
    const d = plus(e.doc, makeShape(e.doc, { shape: 'ellipse', w: 40, h: 40, strokeWidth: 0 }, { x: 300, y: 300 }));
    const other = d.layers.at(-1)!.id;
    expect(layerMenu(d, [e.id, other], e.id, FULL_PROFILE, d).mix).toEqual({
      label: 'Mixer en une animation…',
      tip: 'Fait un seul calque animé des calques choisis : l’évolution y est gardée, figée image par image',
      reason: null,
    });
  });

  test('a locked layer: Mixer says it', () => {
    const locked = { ...doc, layers: doc.layers.map((l, i) => (i === 0 ? { ...l, locked: true } : l)) };
    expect(layerMenu(locked, [a, b], a, FULL_PROFILE).mix?.reason).toBe('Un calque est verrouillé');
  });

  test('a profile without mixing: neither Mixer, nor Combiner, nor Pixelliser', () => {
    const reduced = { ...FULL_PROFILE, mix: { vector: false, booleans: false, raster: false } };
    const m = layerMenu(doc, [a, b], a, reduced);
    expect([m.mix, m.combine, m.pixelise]).toEqual([null, null, null]);
    const vectorsOnly = { ...FULL_PROFILE, mix: { vector: true, booleans: false, raster: false } };
    expect(layerMenu(doc, [a, b], a, vectorsOnly).mix?.label).toBe('Mixer en un vecteur');
    expect(layerMenu(doc, [a], a, vectorsOnly).pixelise).toBeNull();
  });
});
