// A text on its way (add-draw-motion task 3.6; spec « Évolution : le texte »): the mode chosen from the two texts,
// a counter's numbers, typing by grapheme with the whole text laid out, a deterministic scramble.
import { describe, expect, it } from 'vitest';
import { countApplies, countText, graphemes, resolveTextMode, scrambleText, typeText } from './text-motion.js';

describe('the mode « Automatique »', () => {
  it('counts when only numbers change, types with a shared start or an empty side, fades otherwise', () => {
    expect(resolveTextMode('Score : 0', 'Score : 100', 'auto')).toBe('count');
    expect(resolveTextMode('1,5 km', '12.25 km', 'auto')).toBe('count');
    expect(resolveTextMode('Bonjour', 'Bonjour Léa !', 'auto')).toBe('type');
    expect(resolveTextMode('Bonjour Paul', 'Bonjour Marie', 'auto')).toBe('type');
    expect(resolveTextMode('', 'Salut', 'auto')).toBe('type');
    expect(resolveTextMode('Salut', '', 'auto')).toBe('type');
    expect(resolveTextMode('Chat', 'Dog', 'auto')).toBe('fade');
    expect(resolveTextMode('1 et 2', '1 et', 'auto')).toBe('type'); // not as many numbers
  });

  it('keeps a mode chosen by hand; « Compteur » where it does not apply is « Automatique »', () => {
    expect(resolveTextMode('Score : 0', 'Score : 100', 'fade')).toBe('fade');
    expect(resolveTextMode('Chat', 'Dog', 'scramble')).toBe('scramble');
    expect(resolveTextMode('Chat', 'Chaton', 'count')).toBe('type');
    expect(countApplies('a 1 b 2', 'a 3 b 4')).toBe(true);
    expect(countApplies('a 1 b', 'a 3 c')).toBe(false);
  });
});

describe('« Compteur »', () => {
  it('Un score qui compte: 0 → 100 shows 53 on the 11th of 20 frames (rounded)', () => {
    expect(countText('Score : 0', 'Score : 100', 1000 / 1900)).toBe('Score : 53');
    expect(countText('Score : 0', 'Score : 100', 1)).toBe('Score : 100');
  });

  it('rounds to the most decimals of the two, with the end’s separator; no « -0 »', () => {
    expect(countText('1.5 €', '3,25 €', 0.25)).toBe('1,94 €');
    expect(countText('2', '3.5', 0.5)).toBe('2.8');
    expect(countText('-5', '5', 0.5)).toBe('0');
    expect(countText('a 1 b 10', 'a 3 b 20', 0.5)).toBe('a 2 b 15');
    expect(countText('0', '100', 1.1)).toBe('110'); // « Rebond » goes past
  });
});

describe('« Machine à écrire »', () => {
  it('Écrire sans saut de ligne: the whole end text is laid out, its letters revealed one by one', () => {
    const seen = [0.01, 0.2, 0.5, 0.8, 0.99].map(e => typeText('Bonjour', 'Bonjour Léa !', e));
    for (const s of seen) expect(s.text).toBe('Bonjour Léa !');
    const shown = seen.map(s => s.reveal);
    expect(shown[0]).toBe(7);
    expect(shown).toEqual([...shown].sort((a, b) => a! - b!));
    expect(shown[4]).toBe(12);
    expect(typeText('Bonjour', 'Bonjour Léa !', 1)).toEqual({ text: 'Bonjour Léa !', reveal: null });
  });

  it('erases the start down to the shared start (its own layout), then writes the end', () => {
    expect(typeText('Bonjour Paul', 'Bonjour Marie', 0.2)).toEqual({ text: 'Bonjour Paul', reveal: 11 });
    expect(typeText('Bonjour Paul', 'Bonjour Marie', 4 / 9)).toEqual({ text: 'Bonjour Marie', reveal: 8 });
    expect(typeText('Salut', '', 0.5)).toEqual({ text: 'Salut', reveal: 3 });
    expect(typeText('même', 'même', 0.5)).toEqual({ text: 'même', reveal: null });
  });

  it('types by grapheme: an emoji whole', () => {
    expect(graphemes('Hi 👍🏽👨‍👩‍👧')).toEqual(['H', 'i', ' ', '👍🏽', '👨‍👩‍👧']);
    const t = typeText('Hi', 'Hi 👍🏽👨‍👩‍👧', 0.7);
    expect(t).toEqual({ text: 'Hi 👍🏽👨‍👩‍👧', reveal: 4 });
  });
});

describe('« Brouillage »', () => {
  it('settles from left to right, the rest drawn by a deterministic chance, spaces kept', () => {
    const a = scrambleText('ABCD EFGH', 0.5, 'layer:frame');
    expect(a).toBe(scrambleText('ABCD EFGH', 0.5, 'layer:frame'));
    expect(a.slice(0, 4)).toBe('ABCD');
    expect(a[4]).toBe(' ');
    expect(a).toHaveLength(9);
    expect(scrambleText('ABCD EFGH', 0.5, 'layer:other')).not.toBe(a);
    expect(scrambleText('ABCD EFGH', 1, 'x')).toBe('ABCD EFGH');
    expect(scrambleText('ABCD EFGH', 0.01, 'x').slice(0, 4)).not.toBe('ABCD');
  });
});
