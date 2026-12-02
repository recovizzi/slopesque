import { describe, expect, it } from 'vitest';
import { Poll, Wheel } from './index.js';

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
    expect(Poll.fromSvg(3, 150 + 64 * q[0], 98 + 64 * q[1] - 0.1)).not.toBeNull();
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
});

describe('Roulette', () => {
  it('propositions without weight share what is left of 100; over 100 is refused', () => {
    const items = [
      { label: 'Pizza', weight: '50' },
      { label: 'Sushi', weight: '' },
      { label: 'Tacos', weight: '' },
    ];
    expect(Wheel.shares(items).map(Math.round)).toEqual([50, 25, 25]);
    expect(
      Wheel.problem([
        { label: 'A', weight: '80' },
        { label: 'B', weight: '30' },
      ]),
    ).toBe('over');
  });
  it('the winner is the sector under the drawn angle', () => {
    expect(Wheel.sectorAt([50, 25, 25], 10)).toBe(0);
    expect(Wheel.sectorAt([50, 25, 25], 200)).toBe(1);
    const s = Wheel.draw([
      { label: 'A', weight: '' },
      { label: 'B', weight: '' },
    ]);
    expect(s.winner).toBe(Wheel.sectorAt(s.shares, s.angle));
  });
});
