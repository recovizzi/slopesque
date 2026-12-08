// The Tarot's table in words (no DOM): the bids, what the middle of the table says, which of my cards can be chosen, my choice (the count in words: results.ts). The
// rules of the game themselves: engines' Tarot.
import { Tarot as TA } from '@slopesque/engines';
import { SUIT_EMOJI, trickClosed } from '../model';

type Bid = TA.Bid;
type Tarot = TA.Tarot;
type TCard = TA.TCard;
const { BIDS } = TA;

export const bidName = (b: Bid) => (b === 'pass' ? 'Passe' : BIDS[b].name);
/** What the player whose turn it is has to do, by phase. */
export const DOING: Record<Tarot['phase'], string> = {
  bid: 'parler',
  call: 'appeler un Roi',
  dog: "faire l'écart",
  play: 'jouer',
  done: '',
};

/** The highest bid said so far (null: everyone passed, or no one spoke). */
export function bestBid(t: Tarot) {
  const said = Object.values(t.bids).filter((b): b is Exclude<Bid, 'pass'> => b !== 'pass');
  return said.length ? said.reduce((a, b) => (BIDS[b].mult > BIDS[a].mult ? b : a)) : null;
}

/** The trick just completed, still on the table until it goes to its winner (`showLast`). */
export const closedTrick = (t: Tarot, showLast: boolean) => t.phase === 'play' && trickClosed(t, showLast);

/** The line under the middle of the table: the bids, the call, the chien, the trick (what is asked), by phase. */
export function pileText(t: Tarot, me: string, name: (seat: string) => string, showLast: boolean) {
  if (t.phase === 'bid') {
    const best = bestBid(t);
    return best ? `Enchère la plus haute : ${bidName(best)}` : 'Chacun parle une fois : plus haut, ou passe';
  }
  if (t.phase === 'call')
    return t.taker === me
      ? "À 5 : appelle un Roi — celui qui l'a sera ton partenaire, sans le dire, jusqu'à ce qu'il le joue"
      : `${name(t.taker!)} appelle un Roi…`;
  if (t.phase === 'dog')
    return `Le chien, pris par ${name(t.taker!)} : ${t.taker === me ? `écarte-en ${TA.ecartSize(t)} (ni Roi ni bout)` : 'il fait son écart…'}`;
  if (t.phase !== 'play') return '';
  if (closedTrick(t, showLast)) return `${name(t.lastWinner!)} remporte le pli`;
  if (!t.trick.length && t.lastWinner) return `${name(t.lastWinner)} ouvre`;
  const lead = t.trick.find(p => p.card.kind !== 'excuse')?.card;
  if (!lead) return "À l'entame";
  return lead.kind === 'trump'
    ? 'Atout demandé : monte si tu peux'
    : `${SUIT_EMOJI[lead.s!]} demandé : fournis, sinon coupe (et surcoupe)`;
}

/** My hand now: `active` when I choose (my card to play, my écart), `ok` the cards I may choose (all of them else). */
export function handState(t: Tarot, me: string) {
  const mine = t.hands[me] ?? [],
    myTurn = t.turn === me,
    dog = t.phase === 'dog' && t.taker === me;
  const ok = t.phase === 'play' && myTurn ? TA.legal(t, me) : dog ? mine.filter(cd => TA.canDiscard(t, cd)) : mine;
  return { ok: new Set(ok.map(cd => cd.id)), active: (t.phase === 'play' && myTurn) || dog };
}

/** A card clicked in my hand: in the écart, chosen or no longer (up to its size); in play, chosen, then clicked again
 *  to play it (`play`); else nothing. */
export function pick(
  t: Tarot,
  me: string,
  chosen: ReadonlySet<string>,
  id: string,
): { chosen: ReadonlySet<string> } | { play: string } | null {
  const card = (t.hands[me] ?? []).find(x => x.id === id);
  if (!card) return null;
  if (t.phase === 'dog' && t.taker === me) {
    const next = new Set(chosen);
    if (next.has(id)) next.delete(id);
    else if (TA.canDiscard(t, card) && next.size < TA.ecartSize(t)) next.add(id);
    return { chosen: next };
  }
  if (t.phase === 'play' && t.turn === me && TA.legal(t, me).some(x => x.id === id))
    return chosen.has(id) ? { play: id } : { chosen: new Set([id]) };
  return null;
}

/** My trumps and bouts (a badge by my buttons). */
export const trumpCount = (hand: TCard[]) => ({
  trumps: hand.filter(cd => cd.kind !== 'suit').length,
  bouts: hand.filter(TA.isBout).length,
});

/** The rules' example cards: a suit card, a trump (0: the Excuse). */
export const suitCard = (s: 'S' | 'H' | 'D' | 'C', r: number): TCard => ({ id: `${s}${r}`, kind: 'suit', r, s });
export const trumpCard = (r: number): TCard => ({ id: `T${r}`, kind: r ? 'trump' : 'excuse', r });
