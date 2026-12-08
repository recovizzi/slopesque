import { describe, expect, it } from 'vitest';
import { castVote, closeVote, needed, startVote } from './votes.js';

describe('votes', () => {
  const base = { kind: 'activity' as const, by: 'a', label: 'propose de passer au Tarot à 5' };
  it('the launcher votes yes; the target of a kick does not vote', () => {
    expect(startVote(base, ['a', 'b', 'c']).yesVoters).toEqual(['a']);
    expect(startVote({ ...base, kind: 'kick', target: 'c' }, ['a', 'b', 'c']).voters).toEqual(['a', 'b']);
  });
  it('half the voters (rounded up) must vote; the majority wins; a tie is no', () => {
    let v = startVote(base, ['a', 'b', 'c', 'd', 'e']);
    expect(needed(v)).toBe(3);
    expect(closeVote(v).result).toBe('quorum');
    v = castVote(v, 'b', false)!.vote;
    expect(closeVote(v).result).toBe('quorum');
    v = castVote(v, 'c', true)!.vote;
    expect(closeVote(v).result).toBe('yes');
    const tie = castVote(startVote(base, ['a', 'b']), 'b', false)!;
    expect(tie.done).toBe(true);
    expect(closeVote(tie.vote).result).toBe('no');
  });
  it("a vote can be changed; outsiders can't vote", () => {
    const v = startVote(base, ['a', 'b', 'c']);
    const once = castVote(v, 'b', false)!.vote,
      twice = castVote(once, 'b', true)!.vote;
    expect([twice.yesVoters, twice.noVoters]).toEqual([['a', 'b'], []]);
    expect(castVote(v, 'z', true)).toBeNull();
  });
});
