// The limits' short words (spec « Calques », « Pinceau et calque d'encre », « Animation »): a label, no sentence.
import { describe, expect, test } from 'vitest';
import { refusalLabel, refusalReason } from './refusals';

describe('a refusal in a few words', () => {
  test('the layers and the strokes, with their count', () => {
    expect(refusalLabel({ kind: 'layers', limit: 10, count: 10 })).toBe('10 calques au plus (10/10)');
    expect(refusalLabel({ kind: 'inkStrokes', limit: 500, count: 500 })).toBe('500 traits au plus (500/500)');
  });

  test('the animation’s limits; an animation refused as such: nothing', () => {
    expect(refusalLabel({ kind: 'frames', limit: 150, count: 151 })).toBe('150 images au plus');
    expect(refusalLabel({ kind: 'duration', limit: 20_000, ms: 21_000 })).toBe('20 s au plus');
    expect(refusalLabel({ kind: 'side', limit: 800, width: 1024, height: 768 })).toBe(
      '800 px au plus pour une animation',
    );
    expect(refusalLabel({ kind: 'animation' })).toBeNull();
    expect(refusalLabel({ kind: 'between' })).toBe('Image intermédiaire — modifiez le Début ou la Fin');
  });
});

describe('a refusal as the reason of a greyed control', () => {
  test('has its words, or « Impossible ici » when it has none', () => {
    expect(refusalReason({ kind: 'frames', limit: 150, count: 151 })).toBe('150 images au plus');
    expect(refusalReason({ kind: 'animation' })).toBe('Impossible ici');
  });
});
