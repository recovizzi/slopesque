// A rotation gesture's turn: the moves' changes of angle added up, so its sense and its turns survive the half turn
// and the full one; a gesture that did not turn gives none.
import { describe, expect, test } from 'vitest';
import { Turning } from './turning';

/** A gesture from `start` through these angles (as Fabric reports them, within [0, 360)). */
function turn(start: number, angles: readonly number[]) {
  const t = new Turning();
  for (const a of angles) t.move(a, start);
  return t.end();
}

describe('a rotation gesture’s turn', () => {
  test('a quarter to the right, a quarter to the left', () => {
    expect(turn(0, [30, 60, 90])).toBe(90);
    expect(turn(0, [330, 300, 270])).toBe(-90);
  });

  test('a turn and a quarter to the right, without letting go', () => {
    expect(turn(10, [100, 190, 280, 10, 100])).toBe(450);
  });

  test('past the half turn, the sense is kept', () => {
    expect(turn(0, [-120 + 360, -200 + 360])).toBe(-200);
  });

  test('no move: no turn; the next gesture starts from nothing', () => {
    const t = new Turning();
    expect(t.end()).toBeNull();
    t.move(45, 0);
    expect(t.end()).toBe(45);
    t.move(50, 45);
    expect(t.end()).toBe(5);
  });
});
