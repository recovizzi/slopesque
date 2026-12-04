// The layers panel's words: a row's detail, the count, a click on a row.
import { makeInk } from '@slopesque/draw';
import { describe, expect, test } from 'vitest';
import { plus, withRects } from '../test/docs';
import { chooseLayer, layerCount, layerDetail } from './model';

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
        colour: doc.palette.primary,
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

  test('a click chooses one layer; Maj adds or takes away', () => {
    expect(chooseLayer(['a', 'b'], 'c', false)).toEqual(['c']);
    expect(chooseLayer(['a'], 'b', true)).toEqual(['a', 'b']);
    expect(chooseLayer(['a', 'b'], 'a', true)).toEqual(['b']);
  });
});
