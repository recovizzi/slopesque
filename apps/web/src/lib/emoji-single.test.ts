import { describe, expect, test } from 'vitest';
import { singleEmoji } from './emoji';

const custom = [{ name: 'chat_roux', url: 'u', by: 'a' }];

describe('singleEmoji', () => {
  test('one emoji, spaces around it: the emoji', () => {
    expect(singleEmoji(' 😍 ', [])).toBe('😍');
    expect(singleEmoji('👍🏽', [])).toBe('👍🏽'); // with its skin tone: one grapheme
    expect(singleEmoji('👨‍👩‍👧', [])).toBe('👨‍👩‍👧'); // a family: one grapheme
    expect(singleEmoji('🇫🇷', [])).toBe('🇫🇷');
    expect(singleEmoji('1️⃣', [])).toBe('1️⃣');
  });
  test('one of the room’s emoji', () => {
    expect(singleEmoji(':chat_roux:', custom)).toBe(':chat_roux:');
    expect(singleEmoji(':inconnu:', custom)).toBeNull();
  });
  test('several emoji, text, a digit: a reply', () => {
    expect(singleEmoji('😍😍', [])).toBeNull();
    expect(singleEmoji('😍 trop bien', [])).toBeNull();
    expect(singleEmoji('ok', [])).toBeNull();
    expect(singleEmoji('1', [])).toBeNull();
    expect(singleEmoji('', [])).toBeNull();
  });
});
