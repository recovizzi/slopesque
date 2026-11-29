// Whether a message mentions me (mentions.ts).
import { describe, expect, test } from 'vitest';
import { mentionsMe } from './mentions';

const at = (id: string) => ({ mentions: [{ id, at: 0, len: 4 }] });

describe('mentionsMe', () => {
  test("another player's message that mentions me", () => {
    expect(mentionsMe({ from: 'mia', data: at('me') }, 'me')).toBe(true);
  });
  test('not when it mentions someone else, mentions nobody, or is mine', () => {
    expect(mentionsMe({ from: 'mia', data: at('leo') }, 'me')).toBe(false);
    expect(mentionsMe({ from: 'mia', data: null }, 'me')).toBe(false);
    expect(mentionsMe({ from: 'mia' }, 'me')).toBe(false);
    expect(mentionsMe({ from: 'me', data: at('me') }, 'me')).toBe(false);
  });
  test('not before my account is known, nor from malformed data', () => {
    expect(mentionsMe({ from: 'mia', data: at('') }, '')).toBe(false);
    expect(mentionsMe({ from: 'mia', data: { mentions: [{ id: 'me' }] } }, 'me')).toBe(false);
  });
});
