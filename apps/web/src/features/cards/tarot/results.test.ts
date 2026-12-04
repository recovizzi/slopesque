// The Tarot's deal count in words: who won and by how much, the short breakdown, the computation and who pays whom —
// named steps, never a formula.
import { describe, expect, test } from 'vitest';
import { Tarot as TA } from '@slopesque/engines';
import { pts, signed } from '../model';
import { tarotCount, tarotOutcome, tarotShare, tarotSteps, tarotTitle } from './results';

const name = (id: string) => ({ a: 'Toi', b: 'Biscotte', c: 'Zinzin', d: 'Pépin', e: 'Nougat' })[id]!;
const RESULT: TA.TResult = {
  taker: 'b',
  partner: null,
  bid: 'garde',
  bouts: 2,
  need: 41,
  made: 47.5,
  won: true,
  score: 62,
  marks: { a: -62, b: 186, c: -62, d: -62 },
  petit: 'defense',
  handfuls: -20,
  chelem: 0,
};
const done = (result: TA.TResult, seats = ['a', 'b', 'c', 'd']) =>
  ({ ...TA.deal(seats, null), phase: 'done', result }) as TA.Tarot;
const FORMULA = /[()=]\s*\d|\d\s*[)=]|\+ \d+\)/;

describe("the deal's count in words", () => {
  test('the words: points, signs', () => {
    expect([pts(0), pts(1), pts(1.5), pts(41), pts(36.5)]).toEqual([
      '0 point',
      '1 point',
      '1,5 point',
      '41 points',
      '36,5 points',
    ]);
    expect([signed(12), signed(-10), signed(0)]).toEqual(['+12', '−10', '0']);
  });

  test('a Garde made: who and by how much, then the contract, the points to make and made', () => {
    const t = done(RESULT);
    expect(tarotTitle(t, 'a', name)).toBe('Biscotte gagne sa Garde');
    expect(tarotTitle(t, 'b', name)).toBe('Tu gagnes ta Garde');
    expect(tarotOutcome(t)).toBe('Contrat rempli de 7 points'); // 6,5 rounded, as the count does
    expect(tarotSteps(t)).toEqual([
      { label: 'Contrat', value: 'Garde (× 2)' },
      { label: 'À faire', value: '41 points (2 bouts)' },
      { label: 'Faits', value: '47,5 points' },
    ]);
  });

  test('the computation: named steps whose total is the score; the poignée after the deal', () => {
    const t = done(RESULT),
      steps = tarotCount(t);
    expect(steps).toEqual([
      { label: 'Prime du contrat', value: '+25' },
      { label: 'Écart au contrat', value: '+7' },
      { label: 'Petit au bout (défense)', value: '−10' },
      { label: 'Garde', value: '× 2' },
      { label: 'La donne', value: '+44', total: true },
      { label: 'Poignée', value: '−20' },
      { label: 'Valeur, pour le preneur', value: '+24', total: true },
    ]);
    // the engine's steps make the score (the fixture's 62 is not what the count gives: the steps are the engine's)
    expect(TA.scoreSteps(RESULT).score).toBe(24);
    for (const s of steps) expect(`${s.label} ${s.value}`).not.toMatch(FORMULA);
  });

  test('a Prise without bonus: no multiplier, no subtotal', () => {
    const t = done({ ...RESULT, bid: 'prise', petit: null, handfuls: 0, made: 41, score: 25 });
    expect(tarotOutcome(t)).toBe('Contrat rempli tout juste');
    expect(tarotCount(t).map(s => s.label)).toEqual([
      'Prime du contrat',
      'Écart au contrat',
      'Valeur, pour le preneur',
    ]);
  });

  test('who pays whom: at 4, at 5 alone, at 5 with a partner (me), a fall', () => {
    expect(tarotShare(done(RESULT), 'a')).toBe('Chaque défenseur paie 62 au preneur.');
    expect(tarotShare(done(RESULT), 'b')).toBe('Chaque défenseur te paie 62.');
    expect(tarotShare(done({ ...RESULT, score: -40, won: false }), 'a')).toBe('Le preneur paie 40 à chaque défenseur.');
    const five = ['a', 'b', 'c', 'd', 'e'];
    expect(tarotShare(done({ ...RESULT, marks: { b: 248 } }, five), 'a')).toBe(
      'Seul contre 4 : chaque défenseur paie 62 au preneur.',
    );
    const pair = { ...RESULT, partner: 'a', won: false, score: -50, marks: { a: -50, b: -100 } };
    expect(tarotShare(done(pair, five), 'a')).toBe('Chaque défenseur reçoit 50 ; le preneur paie 100, toi 50.');
    expect(tarotTitle(done(pair, five), 'a', name)).toBe('Biscotte et toi chutez la Garde');
    expect(tarotOutcome(done(pair, five))).toBe('Chute de 7 points');
  });

  test('a fall by little, seen from each seat: the taker, his partner, a defender (CARTES-001)', () => {
    // the engine's count of a Garde at 5 (taker b, partner d) whose Excuse, played last, went to the defence: 38 for 51
    const fell = {
      ...RESULT,
      partner: 'd',
      bouts: 1,
      need: 51,
      made: 38,
      won: false,
      petit: null,
      handfuls: 0,
      score: -76,
      marks: { a: 76, b: -152, c: 76, d: -76, e: 76 },
    };
    const t = done(fell, ['a', 'b', 'c', 'd', 'e']);
    expect(tarotTitle(t, 'b', name)).toBe('Toi et Pépin chutez la Garde');
    expect(tarotTitle(t, 'd', name)).toBe('Biscotte et toi chutez la Garde');
    expect(tarotTitle(t, 'c', name)).toBe('Biscotte et Pépin chutent la Garde');
    expect(tarotOutcome(t)).toBe('Chute de 13 points');
    expect(tarotSteps(t).at(-1)).toEqual({ label: 'Faits', value: '38 points' });
    expect(tarotCount(t).at(-1)).toEqual({ label: 'Valeur, pour le preneur', value: '−76', total: true });
    // half a point short (the Excuse's exchange): lost by one point, never « rempli »
    const short = done({ ...RESULT, petit: null, handfuls: 0, made: 40.5, won: false, score: -52 });
    expect([tarotTitle(short, 'b', name), tarotOutcome(short)]).toEqual(['Tu chutes ta Garde', 'Chute de 1 point']);
  });
});
