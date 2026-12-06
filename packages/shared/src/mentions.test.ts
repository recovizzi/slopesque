import { describe, expect, it } from 'vitest';
import {
  checkMentions,
  findMentions,
  MAX_MENTIONS,
  MAX_PARTICIPANTS,
  mentionsMe,
  mentionsOf,
  participantsOf,
} from './mentions.js';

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
  it('finds « @everyone » and « @activity », standing alone, before a member of that name', () => {
    expect(findMentions('@everyone et @activity, @Léa', [LEA, { id: 'x', name: 'everyone' }])).toEqual([
      { special: 'everyone', at: 0 },
      { special: 'activity', at: 13 },
      { id: 'a1', at: 24 },
    ]);
    expect(findMentions('a@everyone @everyones @Everyone', [])).toEqual([]);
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

describe('checkMentions: the special words', () => {
  const names = new Map([['a1', 'Léa']]);
  it('keeps « @everyone » at its place, with no participants', () => {
    expect(checkMentions('@everyone go', [{ special: 'everyone', at: 0 }], names, ['a1'])).toEqual({
      mentions: [{ special: 'everyone', at: 0, len: 9 }],
    });
  });
  it('keeps « @activity » with the participants frozen once, without doubles', () => {
    const claims = [
      { special: 'activity', at: 0 },
      { special: 'activity', at: 10 },
    ] as const;
    expect(checkMentions('@activity @activity', claims, names, ['a1', 'a2', 'a1'])).toEqual({
      mentions: [
        { special: 'activity', at: 0, len: 9 },
        { special: 'activity', at: 10, len: 9 },
      ],
      participants: ['a1', 'a2'],
    });
  });
  it('drops « @activity » with no participant (none given too), and a special word not at its place', () => {
    expect(checkMentions('@activity', [{ special: 'activity', at: 0 }], names, [])).toEqual({ mentions: [] });
    expect(checkMentions('@activity', [{ special: 'activity', at: 0 }], names)).toEqual({ mentions: [] });
    expect(checkMentions('@everyone', [{ special: 'activity', at: 0 }], names, ['a1'])).toEqual({ mentions: [] });
    expect(checkMentions('x @everyone', [{ special: 'everyone', at: 0 }], names)).toEqual({ mentions: [] });
  });
  it('keeps MAX_PARTICIPANTS at most', () => {
    const many = Array.from({ length: MAX_PARTICIPANTS + 5 }, (_, i) => `p${i}`);
    const r = checkMentions('@activity', [{ special: 'activity', at: 0 }], names, many);
    expect('participants' in r && r.participants).toEqual(many.slice(0, MAX_PARTICIPANTS));
  });
});

describe('mentionsMe: a reply to my message', () => {
  it('counts as a mention of me, never my own reply, nor a reply to someone else or to a gone message', () => {
    expect(mentionsMe({ from: 'mia', data: null, reply: { from: 'me' } }, 'me')).toBe(true);
    expect(mentionsMe({ from: 'me', data: null, reply: { from: 'me' } }, 'me')).toBe(false);
    expect(mentionsMe({ from: 'mia', data: null, reply: { from: 'leo' } }, 'me')).toBe(false);
    expect(mentionsMe({ from: 'mia', data: null, reply: { from: null } }, 'me')).toBe(false);
    expect(mentionsMe({ from: 'mia', reply: null }, 'me')).toBe(false);
    expect(mentionsMe({ from: 'mia', reply: { from: '' } }, '')).toBe(false);
  });
});

describe('mentionsMe: members, « @everyone », « @activity »', () => {
  const msg = (from: string | null, data: unknown) => ({ from, data });
  it('a mention of the member, not of another', () => {
    const m = msg('lea', { mentions: [{ id: 'hugo', at: 0, len: 5 }] });
    expect(mentionsMe(m, 'hugo')).toBe(true);
    expect(mentionsMe(m, 'zoe')).toBe(false);
  });
  it('« @everyone »: every member but the author', () => {
    const m = msg('lea', { mentions: [{ special: 'everyone', at: 0, len: 9 }] });
    expect(mentionsMe(m, 'hugo')).toBe(true);
    expect(mentionsMe(m, 'zoe')).toBe(true);
    expect(mentionsMe(m, 'lea')).toBe(false);
  });
  it('« @activity »: only the participants frozen in the message', () => {
    const m = msg('lea', { mentions: [{ special: 'activity', at: 0, len: 9 }], participants: ['hugo'] });
    expect(mentionsMe(m, 'hugo')).toBe(true);
    expect(mentionsMe(m, 'zoe')).toBe(false);
    expect(mentionsMe(msg('lea', { mentions: [{ special: 'activity', at: 0, len: 9 }] }), 'hugo')).toBe(false);
  });
  it('participants without « @activity » mention no one; my own message never mentions me; no id, no mention', () => {
    expect(mentionsMe(msg('lea', { mentions: [], participants: ['hugo'] }), 'hugo')).toBe(false);
    expect(mentionsMe(msg('hugo', { mentions: [{ id: 'hugo', at: 0, len: 5 }] }), 'hugo')).toBe(false);
    expect(mentionsMe(msg('lea', { mentions: [{ special: 'everyone', at: 0, len: 9 }] }), '')).toBe(false);
    expect(mentionsMe(msg(null, null), 'hugo')).toBe(false);
  });
});

describe('mentionsOf', () => {
  it('reads the special words, their fields only, and no unknown word', () => {
    expect(
      mentionsOf({
        mentions: [
          { special: 'everyone', at: 0, len: 9, extra: 1 },
          { special: 'here', at: 0, len: 5 },
        ],
      }),
    ).toEqual([{ special: 'everyone', at: 0, len: 9 }]);
    expect(participantsOf({ participants: ['a', 3, null, 'b'] })).toEqual(['a', 'b']);
    expect(participantsOf({ participants: 'a' })).toEqual([]);
  });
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
  it("the line of a published proposition: its author's message, its mentions notify", () => {
    const data = { proposal: { id: 1, title: 'T' }, ...at('me') };
    expect(mentionsMe({ from: 'mia', data }, 'me')).toBe(true);
    expect(mentionsMe({ from: 'me', data }, 'me')).toBe(false);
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
