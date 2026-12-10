// The compositions' words: a bake's figures (« 24 images, ≈ 6,2 Mo ») and what its confirmation says, a bar's notes (« coupée », « 3 images
// sautées »), a row's detail (« 12 images », how it plays left to its menu).
import { describe, expect, test } from 'vitest';
import { layerDetail } from '../layers/model';
import { composed, smallRects } from '../test/levels';
import { bakeText, figuresText, weightText } from './bake';
import { compNote } from './CompRow';

describe('words', () => {
  test('figures and weights', () => {
    expect(figuresText(24, 6.2 * 1024 * 1024)).toBe('24 images, ≈ 6,2 Mo');
    expect(figuresText(1, 300)).toBe('1 image, ≈ 1 Ko');
    expect(weightText(380 * 1024)).toBe('≈ 0,4 Mo');
    expect(weightText(50 * 1024)).toBe('≈ 50 Ko');
  });

  test('« Mixer en une animation ? » says what is lost: a composition’s reopening, an evolution’s editing', () => {
    expect(bakeText(false, 0)).toBe('Les calques mixés deviendront un seul calque animé, figé image par image.');
    expect(bakeText(false, 1)).toBe(
      'L’évolution sera gardée, figée image par image : elle ne se modifiera plus comme une évolution.',
    );
    expect(bakeText(true, 2)).toBe(
      'Les compositions mixées ne pourront plus être rouvertes : leurs images seront figées. ' +
        'Les évolutions seront gardées, figées image par image : elles ne se modifieront plus comme des évolutions.',
    );
  });

  test('a bar’s note', () => {
    expect(compNote({ cut: false, skipped: 0 })).toBeNull();
    expect(compNote({ cut: true, skipped: 8 })).toBe('coupée');
    expect(compNote({ cut: false, skipped: 3 })).toBe('3 images sautées');
    expect(compNote({ cut: false, skipped: 1 })).toBe('1 image sautée');
  });

  test('a composition’s detail', () => {
    const base = smallRects(1);
    const { doc } = composed(base, [], [base.layers[0].id]);
    const comp = doc.layers[0];
    if (comp.kind !== 'comp') throw new Error('no composition');
    expect(layerDetail(comp, doc)).toBe('1 image');
    expect(layerDetail({ ...comp, playback: 'once' }, doc)).toBe('1 image');
  });
});
