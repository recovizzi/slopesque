// Which seat a player takes (openspec: fix-seating-order, « Prendre une place »): his own while a robot plays it for
// him in this round, else one no player has held since the table was set (in the table's order), else the one freed
// longest ago. Steps: « +Léa » takes a seat, « -Léa » leaves it; `tick` moves the table's clock on.
import { describe, expect, it } from 'vitest';
import * as Table from './table.js';

type Step = `+${string}` | `-${string}` | 'end' | 'tick';

/** Runs the steps on a table of `n` seats (`round`: a round is being played; « end »: it ends, settle) and says who
 *  sits where (« - »: a robot). The clock moves 1 ms per step unless a step is « tick » (10 s). */
function run(n: number, steps: Step[], round = false) {
  let seats = Table.seatTable([], n),
    now = 1_000,
    inRound = round;
  for (const s of steps) {
    now += s === 'tick' ? 10_000 : 1;
    if (s === 'end') {
      seats = Table.settle(seats).seats;
      inRound = false;
    } else if (s[0] === '+') {
      const r = Table.join(seats, s.slice(1));
      if (typeof r !== 'string') seats = r.seats;
    } else if (s[0] === '-') seats = Table.leave(seats, s.slice(1), inRound, undefined, now);
  }
  return seats.map(s => s.user ?? '-');
}

describe('taking a seat', () => {
  it.each<[string, number, Step[], string[]]>([
    ['in turn: seats 1, 2, 3', 4, ['+Léa', '+Malo', '+Zoé'], ['Léa', 'Malo', 'Zoé', '-']],
    ['a seat never held before one a player left', 4, ['+Léa', '+Malo', '-Léa', '+Zoé'], ['-', 'Malo', 'Zoé', '-']],
    [
      'every free seat held once: the one freed longest ago',
      3,
      ['+Léa', '+Malo', '+Zoé', '-Malo', '-Léa', '+Ana'],
      ['-', 'Ana', 'Zoé'],
    ],
    [
      'freed longest ago, whatever the seats’ order',
      4,
      ['+Léa', '+Malo', '+Zoé', '+Ana', '-Ana', 'tick', '-Léa', '-Malo', '+Hugo', '+Kim'],
      ['Kim', '-', 'Zoé', 'Hugo'],
    ],
    [
      'the spec’s scenario: Ana at the never-held seat 4, Hugo at seat 2 (freed before seat 1)',
      4,
      ['+Léa', '+Malo', '+Zoé', '-Malo', '-Léa', '+Ana', '+Hugo'],
      ['-', 'Hugo', 'Zoé', 'Ana'],
    ],
    [
      'a player coming back between rounds follows the rule',
      3,
      ['+Léa', '+Malo', '-Léa', '+Léa'],
      ['-', 'Malo', 'Léa'],
    ],
    ['a full table', 2, ['+Léa', '+Malo', '+Zoé'], ['Léa', 'Malo']],
  ])('before a round, %s', (_, n, steps, want) => expect(run(n, steps)).toEqual(want));

  it.each<[string, Step[], string[]]>([
    ['his own seat back while a robot plays it for him', ['+Léa', '+Malo', '-Léa', '+Léa'], ['Léa', 'Malo', '-', '-']],
    [
      'another player: never his seat first',
      ['+Léa', '+Malo', '-Léa', '+Zoé', '+Ana', '+Hugo'],
      ['Hugo', 'Malo', 'Zoé', 'Ana'],
    ],
    [
      'after the round: his seat no longer his (the rule)',
      ['+Léa', '+Malo', '-Léa', 'end', '+Léa'],
      ['-', 'Malo', 'Léa', '-'],
    ],
  ])('during a round, %s', (_, steps, want) => expect(run(4, steps, true)).toEqual(want));

  it('the memory goes with a new table (seatTable): every seat never held', () => {
    const seats = Table.seatTable(['Léa'], 3);
    expect(seats.map(s => s.freed)).toEqual([null, null, null]);
    expect(Table.seatFor(seats, 'Malo')?.id).toBe('s1');
  });

  it('two leaves at the same instant keep their order', () => {
    let seats = Table.seatTable(['Léa', 'Malo'], 2);
    seats = Table.leave(seats, 'Malo', false, undefined, 5);
    seats = Table.leave(seats, 'Léa', false, undefined, 5);
    expect(seats.map(s => s.freed)).toEqual([6, 5]);
    expect(Table.seatFor(seats, 'Zoé')?.id).toBe('s1');
  });
});
