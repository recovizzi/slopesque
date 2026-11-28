// La Coinche's deal count in words: by how much, the short breakdown, each team's score part by part — named steps,
// never a formula; their totals are the result's scores.
import { describe, expect, test } from 'vitest';
import { Coinche as CO } from '@slopesque/engines';
import { coincheCount, coincheOutcome, coincheSteps } from './results';

const result = (o: Partial<CO.DealResult> & { value?: number; mult?: 1 | 2 | 4 }): CO.DealResult => ({
  attack: 0,
  contract: { by: 'a', value: o.value ?? 100, suit: 'H', mult: o.mult ?? 1 },
  points: [110, 52],
  belote: null,
  made: true,
  score: [210, 50],
  capot: null,
  ...o,
});
const tn = (t: 0 | 1) => (t ? 'Eux' : 'Nous');
const game = { scores: [210, 50] } as CO.Coinche;

describe("the deal's count in words", () => {
  test('by how much: made, fallen, just made, the belote counted, the capot', () => {
    expect(coincheOutcome(result({}))).toBe('Contrat rempli de 10 points');
    expect(coincheOutcome(result({ points: [98, 64], made: false }))).toBe('Chute de 2 points');
    expect(coincheOutcome(result({ points: [80, 82], belote: 0 }))).toBe('Contrat rempli tout juste');
    expect(coincheOutcome(result({ value: CO.CAPOT, capot: 0 }))).toBe('Capot réussi');
    expect(coincheOutcome(result({ value: CO.CAPOT, made: false }))).toBe('Capot manqué');
  });

  test('the breakdown: to make (82 at least), made by each team, the belote apart, the score', () => {
    expect(coincheSteps(game, result({ value: 80, points: [85, 77], belote: 1 }), tn)).toEqual([
      { label: 'À faire', value: '82 points' },
      { label: 'Faits par Nous', value: '85 points' },
      { label: 'Belote (Eux)', value: '+20' },
      { label: 'Faits par Eux', value: '77 points' },
      { label: 'Score de la partie', value: 'Nous 210 · Eux 50' },
    ]);
    expect(coincheSteps(game, result({ value: CO.CAPOT }), tn)[0]).toEqual({
      label: 'À faire',
      value: 'tous les plis',
    });
  });

  test('each team part by part, its total the score; nothing scored said so', () => {
    const fallen = result({ points: [98, 64], made: false, mult: 2, score: [0, 360] });
    expect(coincheCount(fallen, 1, tn)).toEqual([
      { label: 'Chute des preneurs', value: '+160' },
      { label: 'Contrat 100 ♥ coinché (× 2)', value: '+200' },
      { label: 'Total Eux', value: '+360', total: true },
    ]);
    expect(coincheCount(fallen, 0, tn)).toEqual([
      { label: 'Rien cette donne', value: '0' },
      { label: 'Total Nous', value: '0', total: true },
    ]);
    expect(coincheCount(result({}), 0, tn).map(s => s.label)).toEqual([
      'Plis, arrondis à la dizaine',
      'Contrat 100 ♥',
      'Total Nous',
    ]);
    for (const s of coincheCount(fallen, 1, tn)) expect(`${s.label} ${s.value}`).not.toMatch(/=|\d \+ \d/);
  });

  test('a whole deal played by the engine: the parts add up to its scores', () => {
    const g = CO.newGame(['a', 'b', 'c', 'd']);
    CO.bid(g, 'a', { kind: 'bid', value: 80, suit: 'S' });
    for (const s of ['b', 'c', 'd']) CO.bid(g, s, { kind: 'pass' });
    while (g.phase === 'play') expect(CO.play(g, g.turn!, CO.legal(g, g.turn!)[0]!)).toBe(true);
    const r = g.result!;
    for (const t of [0, 1] as const) {
      const steps = coincheCount(r, t, tn),
        parts = steps.slice(0, -1).reduce((n, s) => n + (Number(s.value.replace('−', '-')) || 0), 0);
      expect(parts).toBe(r.score[t]);
      expect(steps.at(-1)!.value).toBe(r.score[t] ? `+${r.score[t]}` : '0');
    }
  });
});
