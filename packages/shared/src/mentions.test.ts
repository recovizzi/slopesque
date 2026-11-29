import { describe, expect, it } from 'vitest';
import { checkMentions, findMentions, MAX_MENTIONS, mentionsMe, mentionsOf } from './mentions.js';

const LEA = { id: 'a1', name: 'Léa' },
  LEANDRE = { id: 'a2', name: 'Léandre' },
  JP = { id: 'a3', name: 'Jean Paul' };

describe('findMentions', () => {
  it('finds each « @name » of a candidate, the longest name first', () => {
    expect(findMentions('@Léa et @Léandre, @Jean Paul !', [LEA, LEANDRE, JP])).toEqual([
      { id: 'a1', at: 0 },
      { id: 'a2', at: 8 },
      { id: 'a3', at: 18 },
    ]);
  });
  it('needs the name to stand alone: not in an address, not the start of a longer word', () => {
    expect(findMentions('lea@Léa.fr', [LEA])).toEqual([]);
    expect(findMentions('@Léanne', [LEA])).toEqual([]);
    expect(findMentions('(@Léa)', [LEA])).toEqual([{ id: 'a1', at: 1 }]);
  });
  it('takes the first candidate of a name (the one picked), and no empty name', () => {
    expect(findMentions('@Léa', [{ id: 'picked', name: 'Léa' }, LEA, { id: 'x', name: '' }])).toEqual([
      { id: 'picked', at: 0 },
    ]);
    expect(findMentions('@ seul', [{ id: 'x', name: '' }])).toEqual([]);
  });
  it('stops at MAX_MENTIONS', () => {
    expect(findMentions('@Léa '.repeat(MAX_MENTIONS + 3), [LEA])).toHaveLength(MAX_MENTIONS);
  });
});

describe('checkMentions', () => {
  const names = new Map([
    ['a1', 'Léa'],
    ['a2', 'Léandre'],
  ]);
  it('keeps a member written at its place, with its length', () => {
    expect(checkMentions('salut @Léa', [{ id: 'a1', at: 6 }], names)).toEqual({
      mentions: [{ id: 'a1', at: 6, len: 4 }],
    });
  });
  it('refuses an id that is not a member of the room', () => {
    expect(checkMentions('@Léa', [{ id: 'nobody', at: 0 }], names)).toEqual({ stranger: 'nobody' });
  });
  it('drops a claim whose place does not read its current name, and overlaps', () => {
    expect(checkMentions('@Léandre', [{ id: 'a1', at: 0 }], names)).toEqual({ mentions: [] });
    expect(checkMentions('@Léa', [{ id: 'a1', at: 3 }], names)).toEqual({ mentions: [] });
    expect(
      checkMentions(
        '@Léa @Léandre',
        [
          { id: 'a2', at: 5 },
          { id: 'a1', at: 0 },
          { id: 'a1', at: 0 },
        ],
        names,
      ),
    ).toEqual({
      mentions: [
        { id: 'a1', at: 0, len: 4 },
        { id: 'a2', at: 5, len: 8 },
      ],
    });
  });
});

describe('mentionsOf', () => {
  it('reads well-formed mentions only', () => {
    expect(mentionsOf(null)).toEqual([]);
    expect(mentionsOf({ mentions: 'x' })).toEqual([]);
    expect(
      mentionsOf({
        mentions: [{ id: 'a1', at: 0, len: 4 }, { id: 3, at: 0, len: 4 }, { id: 'a2', at: -1, len: 2 }, null],
      }),
    ).toEqual([{ id: 'a1', at: 0, len: 4 }]);
  });
});

describe('mentionsMe', () => {
  const at = (id: string) => ({ mentions: [{ id, at: 0, len: 4 }] });
  it("another player's message that mentions me", () => {
    expect(mentionsMe({ from: 'mia', data: at('me') }, 'me')).toBe(true);
  });
  it('not when it mentions someone else, mentions nobody, or is mine', () => {
    expect(mentionsMe({ from: 'mia', data: at('leo') }, 'me')).toBe(false);
    expect(mentionsMe({ from: 'mia', data: null }, 'me')).toBe(false);
    expect(mentionsMe({ from: 'mia' }, 'me')).toBe(false);
    expect(mentionsMe({ from: 'me', data: at('me') }, 'me')).toBe(false);
  });
  it('not before my account is known, nor from malformed data', () => {
    expect(mentionsMe({ from: 'mia', data: at('') }, '')).toBe(false);
    expect(mentionsMe({ from: 'mia', data: { mentions: [{ id: 'me' }] } }, 'me')).toBe(false);
  });
});
