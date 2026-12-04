import { describe, expect, it } from 'vitest';
import { BotNames, Table } from './index.js';

const PIRATES = ['Barbe-Noire', 'Jack', 'Morgan', 'Anne', 'Kidd', 'Drake', 'Flint', 'Silver', 'Read', 'Teach'];

describe('a set of robots’ names', () => {
  it('Slopesque’s own: 10 names, the rule kept', () => {
    expect(BotNames.DEFAULTS).toHaveLength(BotNames.COUNT);
    expect(BotNames.valid(BotNames.DEFAULTS)).toBe(true);
  });

  it('each name’s problem: empty, too long, the later of two same names (case and spaces around left aside)', () => {
    const names = [...PIRATES];
    names[1] = '   ';
    names[3] = 'Abcdefghijklmno'; // 15
    names[7] = '  barbe-noire ';
    expect(BotNames.problems(names)).toEqual([null, 'empty', null, 'long', null, null, null, 'twin', null, null]);
    expect(BotNames.valid(names)).toBe(false);
  });

  it('a name cleaned: spaces around gone, one space between words; 14 characters counted once cleaned', () => {
    expect(BotNames.clean('  Capitaine   Crochet ')).toBe('Capitaine Crochet');
    const names = [...PIRATES];
    names[0] = '  Abcdefghijklmn  '; // 14 once cleaned
    expect(BotNames.problems(names)[0]).toBeNull();
  });

  it('not 10 names: not a set', () => {
    expect(BotNames.valid(PIRATES.slice(0, 9))).toBe(false);
  });
});

describe('robots named from a set', () => {
  const unique = (seats: Table.CardSeat[]) => new Set(seats.map(s => s.bot)).size === seats.length;

  it('a table of 8 seats: every robot’s name from the set, none twice', () => {
    for (let k = 0; k < 50; k++) {
      const seats = Table.seatTable(['u1'], 8, PIRATES);
      expect(seats.every(s => PIRATES.includes(s.bot))).toBe(true);
      expect(unique(seats)).toBe(true);
    }
  });

  it('without a set: Slopesque’s names', () => {
    const seats = Table.seatTable([], 5);
    expect(seats.every(s => (BotNames.DEFAULTS as readonly string[]).includes(s.bot))).toBe(true);
  });

  it('renamed from another set: all of them, none twice', () => {
    for (let k = 0; k < 50; k++) {
      const seats = Table.renameBots(Table.seatTable(['u1', 'u2'], 8), PIRATES);
      expect(seats.every(s => PIRATES.includes(s.bot))).toBe(true);
      expect(unique(seats)).toBe(true);
      expect(seats.slice(0, 2).map(s => s.user)).toEqual(['u1', 'u2']);
    }
  });

  it('two seats freed at a round’s end, and a player leaving between rounds: names of the set, none twice', () => {
    for (let k = 0; k < 50; k++) {
      let seats = Table.seatTable(['u1', 'u2', 'u3'], 8, PIRATES);
      seats = Table.leave(Table.leave(seats, 'u1', true), 'u2', true);
      const s = Table.settle(seats, PIRATES);
      expect(s.freed).toEqual(['u1', 'u2']);
      expect(unique(s.seats)).toBe(true);
      expect(s.seats.every(x => PIRATES.includes(x.bot))).toBe(true);
      const after = Table.leave(s.seats, 'u3', false, PIRATES);
      expect(unique(after)).toBe(true);
      expect(after[2]).toMatchObject({ user: null, credit: null });
    }
  });
});
