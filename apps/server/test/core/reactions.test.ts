import { describe, expect, it } from 'vitest';
import { reactionsOf } from '../../src/messages/reactions.js';

describe('reactionsOf', () => {
  it('groups who gave each emoji, in the order the reactions were given', () => {
    expect(
      reactionsOf([
        { emoji: '👍', accountId: 'a' },
        { emoji: ':hi:', accountId: 'b' },
        { emoji: '👍', accountId: 'c' },
      ]),
    ).toEqual({ '👍': ['a', 'c'], ':hi:': ['b'] });
    expect(
      Object.keys(
        reactionsOf([
          { emoji: 'b', accountId: 'a' },
          { emoji: 'a', accountId: 'a' },
        ]),
      ),
    ).toEqual(['b', 'a']);
    expect(reactionsOf([])).toEqual({});
  });
});
