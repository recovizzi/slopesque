import { describe, expect, test } from 'vitest';
import { BIG_EMOJI_MAX, bigEmoji } from './emoji';

const custom = [{ name: 'bisou' }, { name: 'chat_roux' }];

describe('bigEmoji (openspec: add-stickers-app, « Grands emoji »)', () => {
  test('one or two emoji, standard or of the room, spaces aside: large', () => {
    expect(BIG_EMOJI_MAX).toBe(2);
    expect(bigEmoji('😂', custom)).toBe(true);
    expect(bigEmoji(' 😂 :bisou: ', custom)).toBe(true);
    expect(bigEmoji(':bisou::chat_roux:', custom)).toBe(true);
    expect(bigEmoji('👨‍👩‍👧🇫🇷', custom)).toBe(true); // a family and a flag: one grapheme each
  });
  test('three or more, a word, an unknown code, nothing: as usual', () => {
    expect(bigEmoji('😂😂😂', custom)).toBe(false);
    expect(bigEmoji(':bisou: 😂 :bisou:', custom)).toBe(false);
    expect(bigEmoji('😂 ok', custom)).toBe(false);
    expect(bigEmoji(':inconnu:', custom)).toBe(false);
    expect(bigEmoji(':bisou:', [])).toBe(false);
    expect(bigEmoji('1', custom)).toBe(false);
    expect(bigEmoji('  ', custom)).toBe(false);
  });
});
