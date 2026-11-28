// The Tarot's deal count in words (openspec card-games, « Résultats lisibles d'un coup d'œil »): who won and by how
// much, a short breakdown in named steps, then the computation on demand — every number from the engine's count
// (`Tarot.scoreSteps`) or the result itself, never a rule made again here.
import { Tarot as TA } from '@slopesque/engines';
import { pts, signed, type Step } from '../model';

type Tarot = TA.Tarot;
type Name = (seat: string) => string;

/** Who won or fell, and the contract: « Léa gagne sa Garde », « Tu chutes ta Prise », « Léa et toi gagnez la
 *  Garde ». */
export function tarotTitle(t: Tarot, me: string, name: Name) {
  const r = t.result!,
    bid = TA.BIDS[r.bid].name,
    verb = r.won ? 'gagn' : 'chut';
  if (!r.partner) return r.taker === me ? `Tu ${verb}es ta ${bid}` : `${name(r.taker)} ${verb}e sa ${bid}`;
  const pair = [r.taker, r.partner].map(id => (id === me ? 'toi' : name(id))).join(' et ');
  const mine = r.taker === me || r.partner === me;
  return `${pair.charAt(0).toUpperCase()}${pair.slice(1)} ${verb}${mine ? 'ez' : 'ent'} la ${bid}`;
}

/** By how much: « Contrat rempli de 12 points », « Chute de 15 points » (the gap the count used: rounded). */
export function tarotOutcome(t: Tarot) {
  const r = t.result!,
    { gap } = TA.scoreSteps(r);
  if (r.won) return gap ? `Contrat rempli de ${pts(gap)}` : 'Contrat rempli tout juste';
  return `Chute de ${pts(gap)}`;
}

/** The short breakdown: the contract and its multiplier, the points to make (by bouts), the points made. */
export function tarotSteps(t: Tarot): Step[] {
  const r = t.result!,
    b = TA.BIDS[r.bid];
  return [
    { label: 'Contrat', value: `${b.name} (× ${b.mult})` },
    { label: 'À faire', value: `${pts(r.need)} (${r.bouts} bout${r.bouts > 1 ? 's' : ''})` },
    { label: 'Faits', value: pts(r.made) },
  ];
}

const SIDE = { taker: 'preneur', defense: 'défense' } as const;

/** The computation, for the taker (signed: against him when he fell): the base, the gap, the Petit au bout, the
 *  contract's multiplier, the deal's value; then the poignées and the chelem; the deal's total. */
export function tarotCount(t: Tarot): Step[] {
  const r = t.result!,
    s = TA.scoreSteps(r),
    extra = s.handfuls !== 0 || s.chelem !== 0;
  return [
    { label: 'Prime du contrat', value: signed(s.base) },
    { label: 'Écart au contrat', value: signed(s.ecart) },
    ...(r.petit ? [{ label: `Petit au bout (${SIDE[r.petit]})`, value: signed(s.petit) }] : []),
    ...(s.mult > 1 ? [{ label: TA.BIDS[r.bid].name, value: `× ${s.mult}` }] : []),
    ...(extra ? [{ label: 'La donne', value: signed(s.deal), total: true }] : []),
    ...(s.handfuls ? [{ label: 'Poignée', value: signed(s.handfuls) }] : []),
    ...(s.chelem ? [{ label: 'Chelem', value: signed(s.chelem) }] : []),
    { label: 'Valeur, pour le preneur', value: signed(s.score), total: true },
  ];
}

/** Who pays whom, from the marks: « Chaque défenseur paie 94 au preneur. », at 5 with a partner both shares. */
export function tarotShare(t: Tarot, me: string) {
  const r = t.result!,
    v = Math.abs(r.score),
    gain = r.score > 0,
    mine = r.taker === me;
  if (!v) return 'Personne ne marque.';
  if (r.partner) {
    const taker = mine ? (gain ? 'tu reçois' : 'tu paies') : gain ? 'le preneur reçoit' : 'le preneur paie',
      partner = r.partner === me ? 'toi' : 'le partenaire';
    return (
      `Chaque défenseur ${gain ? 'paie' : 'reçoit'} ${v} ; ${taker} ${Math.abs(r.marks[r.taker]!)}, ` +
      `${partner} ${Math.abs(r.marks[r.partner]!)}.`
    );
  }
  const text = gain
    ? `chaque défenseur ${mine ? 'te paie' : 'paie'} ${v}${mine ? '' : ' au preneur'}`
    : `${mine ? 'tu paies' : 'le preneur paie'} ${v} à chaque défenseur`;
  return t.seats.length === 5 ? `Seul contre 4 : ${text}.` : `${text.charAt(0).toUpperCase()}${text.slice(1)}.`;
}
