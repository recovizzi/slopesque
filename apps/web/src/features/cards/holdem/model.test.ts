// The Hold'em table's numbers and betting: amounts, chips and piles, the sizes of a raise, what my clicked chips make,
// what I hold, why I wait. States come from the engine (a hand dealt, then moved by hand where a situation needs it).
import { describe, expect, test } from 'vitest';
import { Holdem as H } from '@slopesque/engines';
import {
  addChip,
  allinApart,
  callLabel,
  chipLabel,
  chipLook,
  CHIP_LOOK,
  grouped,
  pendingMove,
  pileOf,
  presetChips,
  sizes,
} from './chips';
import { fmt } from '../model';
import { holding, placeName, waitWhy } from './model';

const cs = (ids: string) => ids.split(' ').map(H.card);
/** Three seats a b c, 1 000 chips, blinds 10 / 20: the button is c, a and b post the blinds, c speaks first. */
function table() {
  const g = H.newGame(['a', 'b', 'c'], { stack: 1000, every: 0 });
  Object.assign(g, { hand: 0, button: 'b', stacks: { a: 1000, b: 1000, c: 1000 } });
  H.dealHand(g);
  g.holes = { a: cs('S2 D7'), b: cs('C3 H9'), c: cs('H14 S14') };
  return g;
}
/** The same hand on the flop with nothing bet yet, c to speak. */
function flop() {
  const g = table();
  Object.assign(g, { street: 'flop', board: cs('C2 D3 H9'), bets: {}, current: 0, acted: [], faced: {}, turn: 'c' });
  return g;
}

test('amounts and places', () => {
  expect(fmt(1000)).toBe((1000).toLocaleString('fr-FR'));
  expect(fmt(1000)).toMatch(/^1\s000$/);
  expect(fmt(60)).toBe('60');
  expect([placeName(1), placeName(2), placeName(3)]).toEqual(['1re', '2e', '3e']);
});

describe('the chips', () => {
  test('look: known values, the white one for an unknown value; label', () => {
    expect(chipLook(25).name).toBe('rouge');
    expect(chipLook(5000)).toBe(CHIP_LOOK[5000]);
    expect(chipLook(7)).toBe(CHIP_LOOK[5]);
    expect([chipLabel(5), chipLabel(500), chipLabel(1000), chipLabel(5000)]).toEqual(['5', '500', '1k', '5k']);
  });

  test('a pile shows up to the max, the count beyond', () => {
    expect(pileOf(25, 3, 6)).toEqual({ shown: 3, more: null, title: '3 jetons de 25' });
    expect(pileOf(25, 1, 6)).toEqual({ shown: 1, more: null, title: '1 jeton de 25' });
    expect(pileOf(100, 6, 6).more).toBeNull();
    const big = pileOf(1000, 9, 6);
    expect([big.shown, big.more]).toEqual([6, '×9']);
    expect(big.title).toBe(`9 jetons de ${fmt(1000)}`);
  });

  test('clicked chips stay as they were, grouped from the biggest', () => {
    expect(grouped([25, 5, 25, 100, 25])).toEqual([
      [100, 1],
      [25, 3],
      [5, 1],
    ]);
    expect(grouped([])).toEqual([]);
  });

  test('a chip is refused beyond my stack', () => {
    expect(addChip([], 25, 100)).toEqual([25]);
    expect(addChip([25, 25, 25], 25, 100)).toEqual([25, 25, 25, 25]);
    const full = [25, 25, 25, 25];
    expect(addChip(full, 5, 100)).toBe(full);
  });

  test('a preset size is my bet in the fewest chips, capped by my stack', () => {
    expect(presetChips(60, 1000)).toEqual([25, 25, 5, 5]);
    expect(presetChips(60, 1000).reduce((x, y) => x + y, 0)).toBe(60);
    expect(presetChips(5000, 150).reduce((x, y) => x + y, 0)).toBe(150);
  });
});

describe('the sizes of a raise', () => {
  test('min, half the pot, the pot (after calling), all-in', () => {
    // pot 30, c owes 20: half = 20 + 50 / 2 = 45, pot = 20 + 30 + 20 = 70
    expect(sizes(table(), 'c')).toEqual({ min: 40, half: 45, pot: 70, max: 1000 });
  });

  test('clamped to the minimum and to the stack', () => {
    const g = flop(); // pot 30, nothing to call: half = 15 (under the minimum 20), pot = 30
    expect(sizes(g, 'c')).toEqual({ min: 20, half: 20, pot: 30, max: 1000 });
    g.stacks.c = 25;
    expect(sizes(g, 'c')).toEqual({ min: 20, half: 20, pot: 25, max: 25 });
  });

  test('null when there is no raise option (not my turn, or nobody to raise against)', () => {
    expect(sizes(table(), 'a')).toBeNull();
    const g = table();
    g.stacks.a = 0;
    g.stacks.b = 0;
    expect(sizes(g, 'c')).toBeNull();
  });
});

describe('what my clicked chips make', () => {
  test('nothing to play: not my turn, or no chips clicked', () => {
    expect(pendingMove(table(), 'a', 40)).toEqual({ move: null, label: 'Clique tes jetons pour miser' });
    expect(pendingMove(table(), 'c', 0)).toEqual({ move: null, label: 'Clique tes jetons pour miser' });
  });

  test('not enough to call, then a call', () => {
    expect(pendingMove(table(), 'c', 10)).toEqual({ move: null, label: 'Encore 10 pour suivre' });
    expect(pendingMove(table(), 'c', 20)).toEqual({ move: { act: 'call' }, label: 'Suivre 20' });
  });

  test('all my chips: all-in', () => {
    expect(pendingMove(table(), 'c', 1000)).toEqual({ move: { act: 'allin' }, label: `Tapis ${fmt(1000)}` });
    expect(pendingMove(table(), 'c', 3000).move).toEqual({ act: 'allin' });
  });

  test('below the minimum raise, then a raise', () => {
    expect(pendingMove(table(), 'c', 30)).toEqual({ move: null, label: 'Relance minimum : 40' });
    expect(pendingMove(table(), 'c', 60)).toEqual({ move: { act: 'raise', to: 60 }, label: 'Relancer à 60' });
  });

  test('the first bet of a street says « Miser »', () => {
    expect(pendingMove(flop(), 'c', 50)).toEqual({ move: { act: 'raise', to: 50 }, label: 'Miser 50' });
  });

  test('no raise possible: call instead', () => {
    const g = table();
    g.stacks.a = 0;
    g.stacks.b = 0;
    expect(pendingMove(g, 'c', 30)).toEqual({ move: null, label: 'Plus de relance possible : suis' });
  });
});

describe('the buttons', () => {
  test('callLabel: speak, call, call with everything', () => {
    const g = table();
    expect(callLabel(H.options(g, 'c')!, 1000)).toBe('Suivre 20');
    expect(callLabel(H.options(g, 'c')!, 20)).toBe(`Suivre — tapis 20`);
    expect(callLabel(H.options(flop(), 'c')!, 1000)).toBe('Parler');
  });

  test('allinApart: only when all-in is more than a call', () => {
    const g = table();
    expect(allinApart(g, 'c', H.options(g, 'c')!)).toBe(true);
    g.stacks.c = 15; // all-in for less than the bet to match: it is just a call
    expect(allinApart(g, 'c', H.options(g, 'c')!)).toBe(false);
    g.stacks.c = 20;
    expect(allinApart(g, 'c', H.options(g, 'c')!)).toBe(false);
  });
});

describe('what I hold', () => {
  test('before the flop: a pair, or the two cards (suited or not)', () => {
    const g = table();
    expect(holding(g, 'c')).toBe(H.handName(H.evaluate(g.holes.c!)));
    expect(holding(g, 'c')).toMatch(/^Paire/);
    g.holes.c = cs('H13 H14');
    expect(holding(g, 'c')).toBe('As et Roi, assortis');
    g.holes.c = cs('C8 H14');
    expect(holding(g, 'c')).toBe('As et 8');
  });

  test('after the flop: the best hand with the board', () => {
    const g = table();
    g.holes.c = cs('H14 S14');
    g.board = cs('D14 C3 H9');
    expect(holding(g, 'c')).toBe(H.handName(H.evaluate(cs('H14 S14 D14 C3 H9'))));
    expect(holding(g, 'c')).toMatch(/^Brelan/);
  });

  test('hidden or missing cards: nothing', () => {
    const g = table();
    g.holes.c = [
      { id: '', r: 0, s: 'S' },
      { id: '', r: 0, s: 'S' },
    ];
    expect(holding(g, 'c')).toBe('');
    expect(holding(g, 'nobody')).toBe('');
  });
});

describe('why I wait', () => {
  test('out, folded, the hand ending, all-in, waiting', () => {
    const g = table();
    expect(waitWhy(g, 'a')).toBe('Attends ton tour…');
    g.stacks.a = 0;
    expect(waitWhy(g, 'a')).toBe('Tapis : les cartes vont parler.');
    g.folded.push('b');
    expect(waitWhy(g, 'b')).toBe('Couché : attends la main suivante.');
    g.street = 'showdown';
    expect(waitWhy(g, 'c')).toBe('Main suivante dans un instant…');
    g.out.push('c');
    g.places.c = 3;
    expect(waitWhy(g, 'c')).toBe('Éliminé : 3e place. Tu regardes la fin de la partie.');
  });
});
