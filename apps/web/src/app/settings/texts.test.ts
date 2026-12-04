// The host's numbers of seats in Partie (openspec: fix-seating-order): never fewer than the players seated — those
// greyed, the reason said.
import { describe, expect, test } from 'vitest';
import { seatOptions, tooFewNote } from './texts';

describe('« Joueurs »: never fewer seats than the players seated', () => {
  test.each([
    ['nobody seated: every number', 'tdc', 0, [], ''],
    ['3 seated at the Trou du cul: every number (3 the least)', 'tdc', 3, [], ''],
    ['5 seated at the Trou du cul: 3 and 4 greyed', 'tdc', 5, [3, 4], ' 5 joueurs sont assis : pas moins de 5 places.'],
    ['5 seated at the Tarot: 4 greyed', 'tarot', 5, [4], ' 5 joueurs sont assis : pas moins de 5 places.'],
    ['2 seated at the Hold’em: every number', 'holdem', 2, [], ''],
  ] as const)('%s', (_, game, seated, greyed, note) => {
    expect(
      seatOptions(game, seated)
        .filter(o => o.disabled)
        .map(o => o.value),
    ).toEqual(greyed);
    expect(tooFewNote(game, seated)).toBe(note);
  });
});
