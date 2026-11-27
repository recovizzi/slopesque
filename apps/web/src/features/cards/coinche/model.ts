// La Coinche's table in words (no DOM): the seats around me and the teams' names, each seat's word in the bidding,
// the trump of the deal, the line under the middle, my hand (sorted, the cards I can play, my choice), the bidding
// bar, the piles of won tricks, the deal's count and the next deal's countdown. The rules of the game: engines'
// Coinche.
import { Coinche as CO } from '@slopesque/engines';
import type { CardsView } from '@slopesque/shared';
import type { ChipTone } from '../model';

type G = CO.Coinche;
type Trump = CO.Trump;
const { CAPOT, SUIT_SIGN, TRUMP_NAME, isSuit, legal, round10, team } = CO;

/** A contract's value: « 100 », « Capot ». */
export const valueName = (v: number) => (v === CAPOT ? 'Capot' : String(v));
/** A coinched contract, in a word (none for a plain one). */
export const multWord = (mult: number) => (mult === 4 ? 'surcoinché' : mult === 2 ? 'coinché' : null);
/** A suit's sign is red (♥ ♦). */
export const redSign = (s: Trump) => s === 'H' || s === 'D';

/** The order around me: my left opponent, my partner across, my right opponent (or the seats' order, watching). */
export const around = (g: G, me: string) =>
  g.seats.includes(me) ? [1, 2, 3].map(k => g.seats[(g.seats.indexOf(me) + k) % 4]!) : g.seats;
/** My team (null: watching). */
export const myTeam = (g: G, me: string) => (g.seats.includes(me) ? team(g, me) : null);

/** The teams' names: « Nous » and « Eux » for a player, the players' names for a spectator. */
export function teamNames(g: G, me: string, name: (seat: string) => string) {
  const mine = myTeam(g, me);
  return (t: 0 | 1) =>
    mine === null
      ? g.seats
          .filter(s => team(g, s) === t)
          .map(name)
          .join(' et ')
      : t === mine
        ? 'Nous'
        : 'Eux';
}

/** A seat's team as its pill shows it (`us` / `them`, or `t0` / `t1` watching) and its word. */
export function seatTeam(g: G, me: string, s: string) {
  const mine = myTeam(g, me),
    t = team(g, s),
    partner = mine !== null && s === CO.partnerOf(g, me);
  return {
    side: mine === null ? `t${t}` : t === mine ? 'us' : 'them',
    word: partner ? 'Partenaire' : mine === null ? `Équipe ${t + 1}` : 'Adversaire',
    partner,
  };
}

/** A seat's last word in this deal's bidding. */
export const lastWord = (g: G, s: string) => [...g.speeches].reverse().find(x => x.by === s) ?? null;

/** The trump of the deal, once the bidding is over. */
export const trumpOf = (g: G) => (g.phase === 'play' || g.phase === 'done' ? (g.contract?.suit ?? null) : null);

/** What the player whose turn it is has to do, by phase. */
export const DOING: Record<G['phase'], string> = { bid: 'parler', play: 'jouer', done: '' };

/** The trick just completed, still on the table until it goes to its winner (`showLast`). */
export const closedTrick = (g: G, showLast: boolean) => !g.trick.length && g.lastTrick.length > 0 && showLast;

/** The line under the middle of the table: the bidding, then who leads, what is asked, who took the trick. */
export function pileText(g: G, name: (seat: string) => string, showLast: boolean) {
  if (g.phase === 'bid')
    return g.coincheBy
      ? 'Coinché : les preneurs peuvent surcoincher (×4), ou passer'
      : "Enchères : de 80 à 160, ou le capot, avec une couleur d'atout — plus haut que le précédent, ou passe";
  if (g.phase !== 'play') return '';
  if (closedTrick(g, showLast)) return `${name(g.lastWinner!)} remporte le pli`;
  if (!g.trick.length) return `${name(g.turn!)} entame`;
  const lead = g.trick[0]!.card,
    trump = trumpOf(g);
  if (lead.s === trump) return 'Atout demandé : monte si tu peux';
  const asked = `${SUIT_SIGN[lead.s]} demandé`;
  if (trump === 'SA') return `${asked} : fournis, sinon défausse ce que tu veux (sans atout)`;
  if (trump === 'TA') return `${asked} : fournis en montant si tu peux, sinon défausse (tout atout)`;
  return `${asked} : fournis ; sinon coupe (surcoupe, ou pisse), sauf si ton partenaire est maître`;
}

/** My hand now, sorted (the trump first once known): `active` when I play, `ok` the cards I may play (all of them
 *  else). */
export function handState(g: G, me: string) {
  const mine = CO.sortHand([...(g.hands[me] ?? [])], trumpOf(g)),
    active = g.phase === 'play' && g.turn === me;
  return { mine, active, ok: new Set((active ? legal(g, me) : mine).map(cd => cd.id)) };
}

/** A card clicked in my hand: in play, on my turn, a legal card is chosen, then clicked again to play it (`play`);
 *  else nothing. */
export function pick(g: G, me: string, chosen: ReadonlySet<string>, id: string) {
  const card = (g.hands[me] ?? []).find(x => x.id === id);
  if (!card || g.phase !== 'play' || g.turn !== me || !legal(g, me).some(x => x.id === card.id)) return null;
  return chosen.has(id) ? { play: id } : { chosen: new Set([id]) as ReadonlySet<string> };
}

/** My hint in play, for the card I chose. */
export function playHint(g: G, me: string, sel: CO.CCard | undefined) {
  if (g.phase !== 'play') return '';
  if (g.turn !== me) return 'Attends ton tour…';
  return sel ? `Jouer ${CO.cardName(sel)} ?` : 'Choisis une carte (les autres sont grisées)';
}

/** My bid being chosen: a value, a suit. */
export interface BidChoice {
  value: number | null;
  suit: Trump | null;
}
/** The bid can be said: a value still open and a suit chosen. */
export const bidReady = (b: BidChoice, values: number[]) =>
  b.value !== null && b.suit !== null && values.includes(b.value);
/** A trump's name on its button, for a screen reader: « Atout cœur », « Sans atout », « Tout atout ». */
export const trumpLabel = (x: Trump) =>
  isSuit(x) ? `Atout ${TRUMP_NAME[x]}` : x === 'SA' ? 'Sans atout' : 'Tout atout';
/** A bid value's name on its chip, for a screen reader: « 100 points », « Capot ». */
export const valueLabel = (v: number) => (v === CAPOT ? 'Capot' : `${v} points`);
const TONES: ChipTone[] = ['blanc', 'rouge', 'bleu', 'noir', 'violet'];
/** A bid value's chip: a colour for two values, darker as they rise (80 and 90 white, 100 and 110 red, 120 and 130
 *  blue, 140 and 150 black, 160 purple); the capot, a stack of gold. */
export const valueTone = (v: number): ChipTone =>
  v === CAPOT ? 'jaune' : TONES[Math.max(0, Math.min(TONES.length - 1, Math.floor((v - 80) / 20)))]!;
/** A trump's button: its title. */
export const suitTitle = (x: Trump) =>
  isSuit(x)
    ? `Atout ${TRUMP_NAME[x]}`
    : x === 'SA'
      ? "Sans atout : aucune couleur ne coupe, l'As vaut 19"
      : 'Tout atout : chaque couleur est atout, le Valet et le 9 les plus forts';

/** Who took the last trick, while it can be looked at again (this deal, in play). */
export const lastBy = (g: G) => (g.phase === 'play' && g.lastTrick.length ? g.lastWinner : null);
const tricks = (n: number) => `${n} pli${n > 1 ? 's' : ''}`;
const AGAIN = ' · survoler pour revoir le dernier pli';
/** A seat's pile of won tricks, on its pill: its title. */
export const pileTitle = (n: number, last: boolean) => (n ? `${tricks(n)}${last ? AGAIN : ''}` : 'Aucun pli');
/** My pile: its title. */
export const myPileTitle = (n: number, last: boolean) =>
  n ? `Tes plis : ${n}${last ? AGAIN : ''}` : 'Tes plis viendront ici';

/** The deal's count: how it was made or fell, in one line. */
export function countLine(r: NonNullable<G['result']>) {
  const k = r.contract,
    a = r.attack,
    d = (1 - a) as 0 | 1,
    bel = (t: 0 | 1) => (r.belote === t ? ' + belote 20' : ''),
    mult = k.mult > 1 ? ` × ${k.mult}` : '',
    need = Math.max(k.value, 82);
  const why =
    k.value === CAPOT
      ? r.made
        ? 'capot réussi : 500'
        : 'capot manqué : 500 pour la défense'
      : r.made
        ? `${r.points[a]}${bel(a)} ≥ ${need} : ${round10(r.points[a])} + ${k.value}${mult}${bel(a)}`
        : `${r.points[a]}${bel(a)} < ${need} : la défense marque 160 + ${k.value}${mult}${bel(d)}`;
  return `${why}${r.capot !== null ? ' · capot : 250 points de plis' : ''}`;
}
/** The bidders made it or fell: « Nous remplissons », « Léa et Malo chutent ». */
export const madeWords = (team: string, made: boolean) =>
  `${team} ${made ? (team === 'Nous' ? 'remplissons' : 'remplissent') : team === 'Nous' ? 'chutons' : 'chutent'}`;
/** The game won: « Nous gagnons la partie, 1 020 à 860 ». */
export const winWords = (g: G, team: string) =>
  `${team} ${team === 'Nous' ? 'gagnons' : 'gagnent'} la partie, ${Math.max(...g.scores)} à ${Math.min(...g.scores)}`;

/** The next deal: the seats waited for (a player behind), those ready (they clicked « Continuer »), when it starts. */
export function nextDeal(next: CardsView['next'], seats: CardsView['seats']) {
  if (!next) return null;
  const waiting = seats.filter(s => s.user),
    ready = waiting.filter(s => next.ready.includes(s.user!)).map(s => s.id);
  return { at: next.at, ready, waiting: waiting.map(s => s.id) };
}
export type NextDeal = NonNullable<ReturnType<typeof nextDeal>>;
