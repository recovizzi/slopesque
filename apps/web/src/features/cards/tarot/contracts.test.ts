// The Tarot's contracts in words (openspec refactor-architecture, card-games « Barre d'enchères du Tarot »): what
// taking one means with my bouts, where it stands (open, DEAL, CANCEL), its name for a screen reader, the bidding.
import { describe, expect, test } from 'vitest';
import { Tarot as TA } from '@slopesque/engines';
import { bidding, CONTRACTS, contractLabel, contractState, DOG_LINE, terms } from './contracts';

describe('a contract: what taking it means', () => {
  test("the engine's multiplier and chien; the points to make by my bouts", () => {
    expect(CONTRACTS.map(c => terms(c, 1)).map(t => [t.name, t.mult, t.need, DOG_LINE[t.dog]])).toEqual([
      ['Prise', 1, 51, 'chien pris'],
      ['Garde', 2, 51, 'chien pris'],
      ['Garde sans', 4, 51, 'chien pour toi'],
      ['Garde contre', 6, 51, 'chien à la défense'],
    ]);
    expect([0, 1, 2, 3].map(b => terms('garde', b).need)).toEqual([56, 51, 41, 36]);
  });
  test('its name says every detail (the card shows some on hover only)', () =>
    expect(contractLabel('garde', 1, { dealt: false, cancelled: false }, null)).toBe(
      'Garde : multiplie par 2, 51 points avec 1 bout, tu prends le chien',
    ));
});

describe('a contract: where it stands', () => {
  const all = TA.bidsFor({ ...TA.deal(['a', 'b', 'c', 'd'], null) });
  test('nothing bid: all open', () =>
    expect(CONTRACTS.map(c => contractState(c, { open: all, said: null, best: null }))).toEqual(
      CONTRACTS.map(() => ({ dealt: false, cancelled: false, open: true })),
    ));
  test('after a Garde by Léa: Prise and Garde cancelled, named so', () => {
    const best = { bid: 'garde' as const, by: 'Léa' },
      open = ['pass', 'sans', 'contre'] as const;
    const s = CONTRACTS.map(c => contractState(c, { open, said: null, best }));
    expect(s.map(x => [x.cancelled, x.open])).toEqual([
      [true, false],
      [true, false],
      [false, true],
      [false, true],
    ]);
    expect(contractLabel('prise', 2, s[0]!, best)).toMatch(/^Prise — dépassée par la Garde de Léa, plus disponible : /);
    expect(contractLabel('garde', 2, s[1]!, best)).toMatch(/^Garde — déjà prise par Léa, plus disponible : /);
  });
  test('my Prise outbid by a Garde: DEAL and CANCEL', () => {
    const best = { bid: 'garde' as const, by: 'Léa' },
      s = contractState('prise', { open: [], said: 'prise', best });
    expect(s).toEqual({ dealt: true, cancelled: true, open: false });
    expect(contractLabel('prise', 0, s, best)).toBe(
      'Prise — prise par toi, dépassée par la Garde de Léa : multiplie par 1, 56 points avec 0 bout, tu prends le chien',
    );
  });
  test('my Garde, the best: DEAL only', () => {
    const s = contractState('garde', { open: [], said: 'garde', best: { bid: 'garde', by: 'toi' } });
    expect(s).toEqual({ dealt: true, cancelled: false, open: false });
    expect(contractLabel('garde', 1, s, null)).toMatch(/^Garde — prise par toi : /);
  });
});

test('the bidding from the table: what I may say, mine, the best and who said it', () => {
  const t = TA.deal(['a', 'b', 'c', 'd'], null);
  TA.bid(t, 'a', 'prise');
  TA.bid(t, 'b', 'garde');
  const name = (s: string) => ({ a: 'Léa', b: 'Malo' })[s] ?? s;
  expect(bidding(t, 'c', name)).toEqual({
    said: null,
    open: ['pass', 'sans', 'contre'],
    best: { bid: 'garde', by: 'Malo' },
  });
  expect(bidding(t, 'b', name)).toEqual({ said: 'garde', open: [], best: { bid: 'garde', by: 'toi' } });
});
