import { describe, expect, it } from 'vitest';
import { amountOf, creditWord, fmtCredit, tierOf } from './credit.js';

describe('social credit', () => {
  it('a hieroglyph per step, cut halfway', () => {
    expect([5, 7, 8, 14, 15, 59, 60, 100].map(n => `${tierOf(-n).code}/${tierOf(n).code}`).join(' ')).toBe(
      '1301d/13020 1301d/13020 13013/13024 13013/13024 1300f/1304f 1300f/1304f 13012/1302d 13012/1302d',
    );
  });
  it('a whole number from 1 to 1000', () => {
    expect([amountOf('0'), amountOf('12'), amountOf('1000'), amountOf('1001'), amountOf('2.5')]).toEqual([
      null,
      12,
      1000,
      null,
      null,
    ]);
  });
  it('shows a change with its sign (U+2212 for a minus)', () => {
    expect([fmtCredit(0), fmtCredit(12), fmtCredit(-12)]).toEqual(['0', '+12', '\u221212']);
  });
  it('says the amount in the singular for one', () => {
    expect([creditWord(1), creditWord(2)]).toEqual(['1 crédit social', '2 crédits sociaux']);
  });
});
