// La Coinche's deal count in words (openspec card-games, « Résultats lisibles d'un coup d'œil »): by how much the
// bidders made or fell, a short breakdown in named steps (to make, made, the defence, the game's score), then each
// team's score part by part on demand — every number from the engine (`Coinche.margin`, `needOf`, `scoreParts`) or
// the result itself, never a rule made again here.
import { Coinche as CO } from '@slopesque/engines';
import { pts, signed, type Step } from '../model';

type G = CO.Coinche;
type R = CO.DealResult;
type Team = (t: 0 | 1) => string;

/** By how much: « Contrat rempli de 18 points », « Chute de 2 points », « Capot réussi ». */
export function coincheOutcome(r: R) {
  const m = CO.margin(r);
  if (m === null) return r.made ? 'Capot réussi' : 'Capot manqué';
  if (m < 0) return `Chute de ${pts(-m)}`;
  return m ? `Contrat rempli de ${pts(m)}` : 'Contrat rempli tout juste';
}

/** The short breakdown: the points to make, the bidders' and the defence's (the belote apart), the game's score. */
export function coincheSteps(g: G, r: R, tn: Team): Step[] {
  const a = r.attack,
    d = (1 - a) as 0 | 1,
    capot = r.contract.value === CO.CAPOT;
  return [
    { label: 'À faire', value: capot ? 'tous les plis' : pts(CO.needOf(r.contract)) },
    { label: `Faits par ${tn(a)}`, value: pts(r.points[a]) },
    ...(r.belote !== null ? [{ label: `Belote (${tn(r.belote)})`, value: '+20' }] : []),
    { label: `Faits par ${tn(d)}`, value: pts(r.points[d]) },
    { label: 'Score de la partie', value: `${tn(0)} ${g.scores[0]} · ${tn(1)} ${g.scores[1]}` },
  ];
}

const PART: Record<CO.ScorePart['kind'], (k: CO.Contract) => string> = {
  cards: () => 'Plis, arrondis à la dizaine',
  contract: k => `Contrat ${CO.contractName(k)}${k.mult > 1 ? ` (× ${k.mult})` : ''}`,
  fallen: () => 'Chute des preneurs',
  capot: k => `Capot${k.mult > 1 ? ` (× ${k.mult})` : ''}`,
  belote: () => 'Belote',
};

/** One team's score, part by part, then its total for the deal. */
export function coincheCount(r: R, t: 0 | 1, tn: Team): Step[] {
  const parts = CO.scoreParts(r)[t];
  return [
    ...parts.map(p => ({ label: PART[p.kind](r.contract), value: signed(p.value) })),
    ...(parts.length ? [] : [{ label: 'Rien cette donne', value: '0' }]),
    { label: `Total ${tn(t)}`, value: signed(r.score[t]), total: true },
  ];
}
