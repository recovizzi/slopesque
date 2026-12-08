// Which seat a player takes (openspec: fix-seating-order, « Prendre une place »): his own — the last he held, nobody
// seated there since — each time he comes back, else one no player has held since the table was set (in the table's
// order), else the one freed longest ago; a table never has fewer seats than its players (seatsFor). Steps: « +Léa »
// takes a seat, « -Léa » leaves it; `tick` moves the table's clock on.
import { describe, expect, it } from 'vitest';
import { Tarot, Tdc } from './index.js';
import * as Table from './table.js';

type Step = `+${string}` | `-${string}` | `=${number}` | 'end' | 'tick';

/** Runs the steps on a table of `n` seats (`round`: a round is being played; « end »: it ends, settle; « =4 »: the
 *  table brought to 4 seats) and says who sits where (« - »: a robot). The clock moves 1 ms per step unless a step is
 *  « tick » (10 s). */
function run(n: number, steps: Step[], round = false) {
  return table(n, steps, round).map(s => s.player ?? '-');
}
function table(n: number, steps: Step[], round = false) {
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
    else if (s[0] === '=') seats = Table.resize(seats, Number(s.slice(1)));
  }
  return seats;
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
      'a player coming back takes his own seat, a never-held one free',
      3,
      ['+Léa', '+Malo', '-Léa', '+Léa'],
      ['Léa', 'Malo', '-'],
    ],
    [
      'his own seat each time he comes back',
      4,
      ['+Léa', '+Malo', '+Zoé', '-Zoé', '-Léa', '+Zoé', '-Zoé', 'tick', '+Léa', '+Zoé'],
      ['Léa', 'Malo', 'Zoé', '-'],
    ],
    [
      'his seat held by another since: the rule (the spec’s scenario)',
      4,
      ['+Léa', '+Malo', '-Léa', '-Malo', '+Zoé', '+Ana', '+Hugo', '-Hugo', '+Léa'],
      ['-', 'Léa', 'Zoé', 'Ana'],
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
    ['after the round: his seat still his', ['+Léa', '+Malo', '-Léa', 'end', '+Léa'], ['Léa', 'Malo', '-', '-']],
    [
      'rounds later, his seat still his',
      ['+Léa', '+Malo', '-Léa', 'end', 'tick', 'end', '+Zoé', '+Léa'],
      ['Léa', 'Malo', 'Zoé', '-'],
    ],
  ])('during a round, %s', (_, steps, want) => expect(run(4, steps, true)).toEqual(want));

  it('the memory goes with a new table (seatTable): every seat never held but the players’', () => {
    const seats = Table.seatTable(['Léa'], 3);
    expect(seats.map(s => s.freedAt)).toEqual([null, null, null]);
    expect(seats.map(s => s.holder)).toEqual(['Léa', null, null]);
    expect(Table.seatFor(seats, 'Malo')?.id).toBe('s1');
  });

  it('two leaves at the same instant keep their order', () => {
    let seats = Table.seatTable(['Léa', 'Malo'], 2);
    seats = Table.leave(seats, 'Malo', false, undefined, 5);
    seats = Table.leave(seats, 'Léa', false, undefined, 5);
    expect(seats.map(s => s.freedAt)).toEqual([6, 5]);
    expect(Table.seatFor(seats, 'Zoé')?.id).toBe('s1');
  });
});

describe('a table never has fewer seats than its players', () => {
  it.each<[string, readonly number[], number, number, number]>([
    ['enough seats: as asked', [3, 4, 5, 6, 7, 8], 3, 4, 4],
    ['as many as players: as asked', [4, 5], 4, 4, 4],
    ['fewer: the smallest size that seats them', [3, 4, 5, 6, 7, 8], 5, 3, 5],
    ['the Tarot: 5 players, 4 asked → 5', [4, 5], 5, 4, 5],
    ['none large enough: the largest', [4], 5, 4, 4],
    ['nobody seated: as asked', [2, 3, 4, 5, 6, 7, 8], 0, 2, 2],
  ])('%s', (_, allowed, players, n, want) => expect(Table.seatsFor(allowed, players, n)).toBe(want));
});

describe('another number of seats (resize): only robots lose a seat, neutral ones first', () => {
  /** Who sits where, a robot keeping a departed player's seat shown « (Léa) ». */
  const shown = (seats: Table.CardSeat[]) => seats.map(s => s.player ?? (s.holder ? `(${s.holder})` : '-'));
  it.each<[string, number, Step[], string[]]>([
    ['more seats: neutral robots after the last', 3, ['+Léa', '+Malo', '=5'], ['Léa', 'Malo', '-', '-', '-']],
    [
      'fewer: the neutral robots, the last first; the players keep their seats',
      6,
      ['+Léa', '+Ana', '+Malo', '-Ana', '+Zoé', '-Zoé', '+Zoé', '=4'],
      ['Léa', '(Ana)', 'Malo', 'Zoé'],
    ],
    [
      'no neutral robot left: a departed player’s seat goes',
      5,
      ['+Léa', '+Ana', '+Malo', '+Zoé', '+Hugo', '-Ana', '-Hugo', '=4'],
      ['Léa', 'Malo', 'Zoé', '(Hugo)'],
    ],
    [
      'departed players’ seats: the one freed longest ago first',
      5,
      ['+Léa', '+Ana', '+Malo', '+Hugo', '+Zoé', '-Hugo', 'tick', '-Ana', '=4'],
      ['Léa', '(Ana)', 'Malo', 'Zoé'],
    ],
    ['never fewer seats than players', 4, ['+Léa', '+Malo', '+Zoé', '=2'], ['Léa', 'Malo', 'Zoé']],
  ])('%s', (_, n, steps, want) => expect(shown(table(n, steps))).toEqual(want));

  it('the kept seats keep their memory: the player back takes his own seat; the removed one’s memory is gone', () => {
    let seats = table(5, ['+Léa', '+Ana', '+Malo', '+Hugo', '+Zoé', '-Hugo', 'tick', '-Ana', '=4']);
    expect(seats.map(s => s.id)).toEqual(['s0', 's1', 's2', 's3']); // numbered again, in the table's order
    expect(Table.seatFor(seats, 'Ana')?.id).toBe('s1'); // hers, kept
    seats = Table.resize(seats, 3); // Malo, Zoé, Léa seated: Ana's seat goes
    expect(shown(seats)).toEqual(['Léa', 'Malo', 'Zoé']);
    expect(seats.some(s => s.holder === 'Ana' || s.holder === 'Hugo')).toBe(false);
  });

  it('a reduced table plays as a new one: the Tarot’s seat 1 speaks first, the 3 of clubs leads the Trou du cul', () => {
    const tarot = Table.resize(table(5, ['+Léa', '+Ana', '+Malo', '+Hugo', '-Ana']), 4),
      ids = tarot.map(s => s.id);
    expect(ids).toEqual(['s0', 's1', 's2', 's3']);
    expect(Tarot.deal(ids, null).turn).toBe('s0');
    const tdc = Table.resize(table(6, ['+Léa', '+Malo']), 3).map(s => s.id),
      t = Tdc.deal(tdc, null, id => id);
    expect(t.turn).toBe(tdc.find(s => t.hands[s]!.some(c => c.id === '3C')));
  });
});
