import { describe, expect, it } from 'vitest';
import { Poll } from './index.js';

describe('Sondage', () => {
  it('a point moved by the arrow keys: from the centre, along the slider, never out of the shape', () => {
    expect(Poll.nudge(2, null, 1, 0)).toEqual([0.6, 0]);
    expect(Poll.nudge(2, [0.95, 0], 1, 0)).toEqual([1, 0]);
    expect(Poll.nudge(2, [0.5, 0], 0, 1)).toEqual([0.5, 0]); // up and down: nothing on a slider
    let p = Poll.nudge(4, null, 1, 0);
    expect(p).toEqual([0.1, 0]);
    for (let i = 0; i < 20; i++) p = Poll.nudge(4, p, 1, 0);
    expect(p[0]).toBeCloseTo(1, 2); // the right corner of the square, not beyond
    let q = Poll.nudge(3, null, 0, 1);
    for (let i = 0; i < 20; i++) q = Poll.nudge(3, q, 0, 1);
    expect(q[1]).toBeCloseTo(0.5, 2); // the triangle's bottom edge
    expect(Poll.inside([q[0], q[1] - 0.1 / 64], Poll.corners(3))).toBe(true);
  });
  it('the minimum of votes: half of the players online rounded up, at most the members, at least 1', () => {
    expect(Poll.minVotes(null, 5, 6)).toBe(3);
    expect(Poll.minVotes(null, 4, 6)).toBe(2);
    expect(Poll.minVotes(null, 1, 1)).toBe(1);
    expect(Poll.minVotes(null, 0, 3)).toBe(1);
    expect(Poll.minVotes(9, 5, 6)).toBe(6); // asked for more than the room has
    expect(Poll.minVotes(4, 2, 6)).toBe(4); // asked: not tied to who is online
  });
  it('groups free answers whatever the case, accents and final punctuation', () => {
    const p = {
      kind: 'free' as const,
      question: 'Un mot ?',
      choices: [],
      pics: [],
      answers: { a: 'Fromage !', b: 'fromage', c: 'Chocolat' },
    };
    const o = Poll.outcome(p, 'h');
    expect(o.ranked[0]).toMatchObject({ value: 2 });
    expect(o.winner).toBe('fromage');
  });
  it("a tie for number 1 is broken by the author's answer", () => {
    const p = {
      kind: 'choices' as const,
      question: 'Où ?',
      choices: ['Japon', 'Islande'],
      pics: [null, null],
      answers: { a: 0, b: 1, h: 1 } as Record<string, Poll.PollAnswer>,
    };
    expect(Poll.outcome(p, 'h')).toMatchObject({ winner: '1', hostEdge: false });
    const tie = { ...p, answers: { a: 0, h: 1 } };
    expect(Poll.outcome(tie, 'h')).toMatchObject({ winner: '1', hostEdge: true });
  });
  it('gradient: a corner takes all, the centre shares equally', () => {
    const cs = Poll.corners(4);
    expect(Poll.shares(cs[0]!, cs)[0]).toBeCloseTo(1);
    expect(Poll.shares([0, 0], cs).map(v => Math.round(v * 100))).toEqual([25, 25, 25, 25]);
  });
  describe('validAnswer', () => {
    const choices = { kind: 'choices' as const, choices: ['a', 'b', 'c'] };
    it('takes an index of the list for the defined choices', () => {
      expect([0, 2].map(i => Poll.validAnswer(choices, i))).toEqual([true, true]);
      expect([3, 'a', [0, 0]].map(a => Poll.validAnswer(choices, a as Poll.PollAnswer))).toEqual([false, false, false]);
    });
    it('takes a text for the free answers, and nothing else', () => {
      const free = { kind: 'free' as const, choices: [] };
      expect(Poll.validAnswer(free, 'tacos')).toBe(true);
      expect(Poll.validAnswer(free, 1)).toBe(false);
    });
    it('takes a point of the gradient: within 1.01 of the centre, on the line from its start for two propositions', () => {
      const flat = { kind: 'gradient' as const, choices: ['a', 'b'] },
        shape = { kind: 'gradient' as const, choices: ['a', 'b', 'c'] };
      expect(Poll.validAnswer(flat, [0.5, 0])).toBe(true);
      expect(Poll.validAnswer(flat, [0.5, 0.2])).toBe(false);
      expect(Poll.validAnswer(flat, [-0.1, 0])).toBe(false);
      expect(Poll.validAnswer(shape, [-0.4, 0.3])).toBe(true);
      expect(Poll.validAnswer(shape, [1.5, 0])).toBe(false);
      expect(Poll.validAnswer(shape, [NaN, 0])).toBe(false);
      expect(Poll.validAnswer(shape, 0)).toBe(false);
    });
  });
});
