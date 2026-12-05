// @vitest-environment happy-dom
// What an evolving text draws on a frame (add-draw-motion design.md § 5.4): « Machine à écrire » lays out the whole
// text, the graphemes still to come transparent (an emoji counted once, a line break not a character of a line), so
// that no word jumps to another line. (The objects themselves need a canvas and a loaded font: the e2e and the
// visual checks see them.)
import { describe, expect, test } from 'vitest';
import { revealStyles } from './drawn';

const UNSEEN = { fill: 'transparent', stroke: 'transparent' };

describe('the graphemes still to come', () => {
  test('« Bonjour » shown of « Bonjour Léa ! »: the rest transparent, on its line', () => {
    const s = revealStyles('Bonjour Léa !', { graphemes: 7 })!;
    expect(Object.keys(s[0]).map(Number)).toEqual([7, 8, 9, 10, 11, 12]);
    expect(s[0][7]).toEqual(UNSEEN);
    expect(revealStyles('Bonjour', { graphemes: 7 })).toBeNull();
  });

  test('an emoji counted once; a line break starts the next line’s characters', () => {
    expect(Object.keys(revealStyles('👍🏽 ok', { graphemes: 2 })![0]).map(Number)).toEqual([2, 3]);
    const s = revealStyles('ab\ncd', { graphemes: 4 })!;
    expect(s[0]).toBeUndefined();
    expect(Object.keys(s[1]).map(Number)).toEqual([1]);
  });
});
