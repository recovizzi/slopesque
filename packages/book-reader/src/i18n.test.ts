import { describe, expect, it } from 'vitest';
import { DICTIONARY, spreadLabel, word } from './i18n.js';

describe('the reader’s words', () => {
  it('French and English have the same words', () => {
    expect(Object.keys(DICTIONARY.en).sort()).toEqual(Object.keys(DICTIONARY.fr).sort());
  });

  it('a book in English says « Sound » and « Full screen »', () => {
    expect(word('en', 'sound')).toBe('Sound');
    expect(word('en', 'fullScreen')).toBe('Full screen');
  });

  it('the page indicator', () => {
    expect(spreadLabel('fr', { closed: null, left: 6, right: 7 }, 14)).toContain('6–7 / 14');
    expect(spreadLabel('fr', { closed: 'front', left: null, right: null }, 14)).toBe(word('fr', 'cover'));
    expect(spreadLabel('en', { closed: null, left: null, right: 1 }, 14)).toContain('1');
  });
});
