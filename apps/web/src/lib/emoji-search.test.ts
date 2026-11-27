import { describe, expect, test } from 'vitest';
import { applyEmojiSuggestion, suggest, type CustomEmoji } from './emoji';

const custom = (names: string[]): CustomEmoji[] => names.map(name => ({ name, url: `/media/${name}` }) as CustomEmoji);

describe('suggest (the :code: search)', () => {
  test('custom emoji whose name starts with what is typed, with their picture', () => {
    expect(suggest('pa', custom(['pain', 'papa', 'lol']))).toEqual([
      { code: 'pain', url: '/media/pain' },
      { code: 'papa', url: '/media/papa' },
    ]);
  });
  test('nothing matches: nothing', () => {
    expect(suggest('zzzz', custom(['pain']))).toEqual([]);
  });
  test('the list stops at the limit (6 by default)', () => {
    const many = custom(Array.from({ length: 10 }, (_, i) => `x${i}`));
    expect(suggest('x', many)).toHaveLength(6);
    expect(suggest('x', many, 3).map(s => s.code)).toEqual(['x0', 'x1', 'x2']);
  });
});

describe('applyEmojiSuggestion (a suggestion taken)', () => {
  test('a standard emoji replaces the typed code with the emoji itself', () => {
    expect(applyEmojiSuggestion('ok :rir', { code: 'rire', emoji: '😂' })).toBe('ok 😂');
    expect(applyEmojiSuggestion(':rir', { code: 'rire', emoji: '😂' })).toBe('😂');
  });
  test('a custom emoji stays its :name: (shown as its picture)', () => {
    expect(applyEmojiSuggestion('ok :pa', { code: 'pain', url: '/media/pain' })).toBe('ok :pain: ');
  });
});
