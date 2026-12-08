// The card table's pure logic, shared by every card game (no DOM): the suits, who plays a seat, the seats a watcher may
// take, the pills' columns, my hand's fan, the clock. The components (PlayingCard, SeatPill, Hand, TableHead…) draw
// from it.
import { hueColor, Table } from '@slopesque/engines';
import { CARD_GAME_NAMES, CARD_PLAYERS } from '@slopesque/shared';
import type { CardGameKey, CardSeatView, CardsView, IntentArgs, IntentName, MemberView } from '@slopesque/shared';

export type Suit = 'S' | 'H' | 'D' | 'C';
export const SUIT_EMOJI: Record<Suit, string> = { S: '♠️', H: '♥️', D: '♦️', C: '♣️' };
export const SUIT_NAME: Record<Suit, string> = { S: 'pique', H: 'cœur', D: 'carreau', C: 'trèfle' };
export const isRed = (s: Suit) => s === 'H' || s === 'D';
/** A trump as a card-shaped toggle shows it (TrumpToggle): a suit, « sans atout », « tout atout ». */
export type TrumpKind = Suit | 'SA' | 'TA';
/** A chip's colour: the `.chip-<tone>` classes of chips.css. */
export type ChipTone = 'blanc' | 'rouge' | 'noir' | 'violet' | 'jaune' | 'bleu';

/** A seat no player is behind (a robot from the start): the table's grey (cards.css). */
export const ROBOT_COLOR = 'var(--cg-robot)';

/** Who a seat shows: a name (« Toi » for me), a colour (`hue` null: a robot's grey), a robot playing it, a photo. */
export interface Seated {
  name: string;
  color: string;
  hue: number | null;
  bot: boolean;
  photo: string | null;
}
export type WhoOf = (seat: string) => Seated;

/** Who plays each seat: its player, or the robot that replaced him (his name and colour until the end of the round,
 *  no photo), or a robot from the start (its own name, grey). */
export function seatWho(seats: CardSeatView[], members: ReadonlyMap<string, MemberView>, me: string): WhoOf {
  return id => {
    const s = seats.find(x => x.id === id),
      uid = s ? (s.player ?? s.scorer) : null,
      m = uid ? members.get(uid) : undefined;
    return {
      name: uid === me ? 'Toi' : (m?.name ?? s?.bot ?? '?'),
      hue: m ? m.hue : null,
      color: m ? hueColor(m.hue) : ROBOT_COLOR,
      bot: !s?.player,
      photo: s?.player ? (m?.photo ?? null) : null,
    };
  };
}

/** Who got a seat's points in the last round (the Trou du cul's results): its last player, or a robot (no points). */
export function paidWho(
  paid: Record<string, string | null>,
  members: ReadonlyMap<string, MemberView>,
  me: string,
  who: WhoOf,
): WhoOf {
  return id => {
    const u = paid[id],
      m = u ? members.get(u) : undefined;
    if (!u) return { ...who(id), bot: true };
    return {
      name: u === me ? 'Toi' : (m?.name ?? '?'),
      hue: m ? m.hue : null,
      color: m ? hueColor(m.hue) : ROBOT_COLOR,
      bot: false,
      photo: null,
    };
  };
}

/** The props of a memoized piece unchanged: each value the same, or a list of plain values with the same content (a
 *  seat's cards, made anew with each view of the table). */
export function sameProps<P extends object>(a: P, b: P) {
  const x = a as Record<string, unknown>,
    y = b as Record<string, unknown>;
  return Object.keys(x).every(
    k => x[k] === y[k] || (Array.isArray(x[k]) && Array.isArray(y[k]) && JSON.stringify(x[k]) === JSON.stringify(y[k])),
  );
}

/** A player's turn has lasted 30 s (`secs`): a vote can make a robot play for him (`vote`: one is running). */
export interface Late {
  seat: string;
  secs: number;
  vote: boolean;
}

/** A seat's share of `Late`, as plain values (a memoized seat compares them): its turn's length, or null. */
export interface SeatLate {
  lateSecs: number | null;
  lateVote: boolean;
}
/** The lateness of the seat `id`: the red edge and « Exclure ? » on its pill (SeatPill), for any game. */
export const lateOf = (late: Late | null, id: string): SeatLate =>
  late?.seat === id ? { lateSecs: late.secs, lateVote: late.vote } : { lateSecs: null, lateVote: false };

/** What a table can ask (CardsStage answers): an intent to the server (its refusal shown under the table), take a
 *  seat (a full table: said on the button), leave it, deal, propose a kick, open the rules. */
export interface TableActions {
  send: <N extends IntentName>(name: N, ...body: IntentArgs<N>) => void;
  join: () => void;
  leave: () => void;
  deal: () => void;
  kick: () => void;
  rules: () => void;
}

/** The table's seats, for a watcher: the free ones (a robot plays them), mine (the seat I'd take is the last I held:
 *  a robot plays it since I left), the robot whose seat I'd take (the server's rule, Table.seatFor), a table found
 *  full. */
export interface JoinSeats {
  free: number;
  total: number;
  mine: boolean;
  /** Mine, and a robot plays this round's hand for me (its points still mine). */
  hand: boolean;
  takes: string;
  full: boolean;
  /** No seat left: I'd wait for one (every game but the Hold'em: openspec fix-seating-order). */
  waits: boolean;
}
/** The watcher's view of these seats (the Hold'em: those still in the game). */
export function joinSeats(seats: CardSeatView[], me: string, who: WhoOf, full: boolean, waits = true): JoinSeats {
  const free = seats.filter(s => !s.player),
    takes = Table.seatFor(seats, me);
  return {
    free: free.length,
    total: seats.length,
    mine: takes?.holder === me,
    hand: takes?.scorer === me,
    takes: takes ? who(takes.id).name : '',
    full,
    waits,
  };
}
/** The watcher's button: take back my seat, take a robot's, wait for one, or none left (a full table: said on it). */
export const joinLabel = (s: JoinSeats) =>
  s.full
    ? `Table complète (${s.total}/${s.total})`
    : s.mine
      ? 'Reprendre ma place'
      : s.free
        ? `Prendre la place de ${s.takes}`
        : s.waits
          ? 'Attendre une place'
          : 'Rejoindre la partie';

/** A game of rounds' words for the watcher: its round (« manche », « donne »), whose points a seat taken gives. */
export interface JoinWords {
  round: string;
  points: string;
}
/** Why the watcher's button says what it says (joinLabel): my seat back (my hand played by a robot this round, or my
 *  seat kept for me), a robot's seat (now, or at the next round once this one is `over`), or none left. */
export function joinWhy(s: JoinSeats, over: boolean, { round, points }: JoinWords) {
  const when = over ? `à la prochaine ${round}` : 'tout de suite';
  return s.hand
    ? `Un robot joue ta main depuis que tu as quitté la table : reprends-la, les points de la ${round} restent les tiens.`
    : s.mine
      ? `Personne ne s'est assis à ta place depuis que tu l'as quittée : reprends-la, tu joues sa main ${when}.`
      : s.free
        ? `${plural(s.free, 'place')} sur ${s.total} ${s.free > 1 ? 'sont jouées' : 'est jouée'} par un robot : prends-en une, tu joues sa main ${when} et ${points} deviennent les tiens.`
        : `Les ${s.total} places sont prises par des joueurs : attends une place, tu t'assiéras à une prochaine ${round}.`;
}

/** What my seat's bar says while I wait for a seat (openspec: fix-seating-order, « Une table complète : attendre une
 *  place »), null when I don't: seated at the next deal (a robot's seat, or one added up to the game's largest size)
 *  — while no deal is on the table (`dealt` false), only a table at its largest makes me wait, until a player
 *  leaves. */
export function waitNote(c: Pick<CardsView, 'game' | 'seats' | 'waiting'>, me: string, dealt: boolean) {
  const i = c.waiting.indexOf(me);
  if (i < 0) return null;
  const max = Math.max(...CARD_PLAYERS[c.game]),
    round = c.game === 'tdc' ? 'la manche' : 'la donne',
    room = c.seats.filter(s => !s.player).length + max - c.seats.length;
  const full = `Tu attends une place : la table est complète (${max} places au plus) ; tu t'assiéras`;
  if (!dealt) return `${full} dès qu'un joueur la quitte.`;
  return i < room
    ? `Tu attends une place : tu t'assiéras à ${round} suivante.`
    : `${full} à ${round} qui suit le départ d'un joueur.`;
}

/** The other seats as the pills show them, left to right (openspec: fix-seating-order), as around a real table seen
 *  from mine: in a game played to the left (`direction`, its official rules: the Hold'em, the Trou du cul) the seat
 *  that plays after me first, the one before me last; in a game played to the right (the Tarot, the Coinche) the other
 *  way round, the seat after me the right-most pill. Watching: as if seated just before the first seat. `table`: the
 *  seats in the table's order (a game's own order, any rotation of it, gives the same for a seated player). */
export function seatsAround(table: readonly string[], me: string, direction: 'left' | 'right'): string[] {
  const i = table.indexOf(me),
    after = i < 0 ? [...table] : [...table.slice(i + 1), ...table.slice(0, i)];
  return direction === 'left' ? after : after.reverse();
}

/** How many pills per row: all on one row up to 4, else two rows. */
export const seatCols = (n: number) => (n <= 4 ? Math.max(1, n) : Math.ceil(n / 2));

interface Fan {
  r: number;
  step: number;
}
/** My hand's fan for the hand's width `w` and a card's size: every card turns around the same point `r` below it, a
 *  flat arc (it rises 34 px at most), the outer cards inside the hand, 0.06 rad between two cards at most. */
export function fanOf(n: number, w: number, cw: number, ch: number): Fan {
  const r = ch * 8;
  const wide = Math.asin(Math.min(1, Math.max(0, (w / 2 - cw / 2 - 4) / (r + ch / 2)))),
    flat = Math.acos(1 - 34 / r);
  return { r, step: n > 1 ? Math.min(0.06, (2 * Math.min(wide, flat)) / (n - 1)) : 0 };
}
/** The i-th card's angle in a fan of n (radians, as the CSS custom property --a takes it). */
export const handAngle = (i: number, n: number, step: number) => ((i - (n - 1) / 2) * step).toFixed(4);

/** A game of tricks: the trick just completed, still on the table until it goes to its winner (`showLast`). */
export const trickClosed = (g: { trick: readonly unknown[]; lastTrick: readonly unknown[] }, showLast: boolean) =>
  !g.trick.length && g.lastTrick.length > 0 && showLast;

/** « s » after a count from 2 (« annexe » → « annexes »). */
export const pluralS = (n: number) => (n > 1 ? 's' : '');
/** « 1 joueur », « 2 joueurs »: a count and its word, in the plural from 2. */
export const plural = (n: number, word: string) => `${n} ${word}${pluralS(n)}`;
/** An amount: « 1 000 ». */
export const fmt = (n: number) => n.toLocaleString('fr-FR');

/** Before the first deal: the game and its number of seats, from the host's settings. */
export function preDealTitle(game: CardGameKey, settings: CardsView['settings']) {
  if (game === 'tarot') return `${CARD_GAME_NAMES.tarot} à ${settings.tarot}`;
  if (game === 'holdem') return `${CARD_GAME_NAMES.holdem} à ${settings.holdem ?? 2}`;
  if (game === 'coinche') return `${CARD_GAME_NAMES.coinche}, 2 contre 2`;
  return `${CARD_GAME_NAMES.tdc} à ${settings.tdc}`;
}

/** A step of a game's results (ResultSteps): its name and its value, in words — never a formula. */
export interface Step {
  label: string;
  value: string;
  total?: boolean;
}
/** « 36,5 »; « 1 point », « 41 points »; « +12 », « −10 », « 0 ». */
const num = (n: number) => String(n).replace('.', ',');
export const pts = (n: number) => `${num(n)} point${Math.abs(n) >= 2 ? 's' : ''}`;
export const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');
