// A card table's seats (openspec: card-games, Regarder, rejoindre ou quitter une table). The engine plays seats (s0,
// s1…): a player sits there, or a robot plays it. The round's points go to the last player who sat there during the
// round; a seat left mid-round keeps its player's name (with the robot icon) until the round ends, then a robot's name.
// Which seat a player takes (openspec: fix-seating-order, « Prendre une place »): his own — the last he held, no other
// player seated there since (`holder`) — each time he comes back, else one no player has held since the table was set,
// else the one freed longest ago (`freedAt`). A table never has fewer seats than its players (`seatsFor`); another number
// of seats removes robots' seats only, neutral ones first (`resize`).
import { DEFAULTS } from './bot-names.js';
import { randomInt } from './random.js';

export interface CardSeat {
  id: string;
  player: string | null; // the player sitting there now; null: a robot plays the seat
  scorer: string | null; // who gets this round's points
  bot: string; // the robot's name
  /** The last player who sat there since the table was set (kept when he leaves); null: no player has held it. */
  holder: string | null;
  /** When a player last left it (ms, the table's clock), since the table was set; null: no player has left it. */
  freedAt: number | null;
}

/** A free name of the set for a robot (none used at the table), drawn at random. */
function robotName(seats: CardSeat[], names: readonly string[] = DEFAULTS) {
  const free = names.filter(n => !seats.some(s => s.bot === n));
  return free[randomInt(Math.max(1, free.length))] ?? 'Robot';
}

/** The seats of a new table: the players who play, then robots up to `min`; each seat a robot's name of `names` (the
 *  host's set of robots' names, else Slopesque's). */
export function seatTable(players: string[], min = 3, names?: readonly string[]): CardSeat[] {
  const seats: CardSeat[] = [];
  for (const [i, u] of players.entries())
    seats.push({ id: `s${i}`, player: u, scorer: u, bot: '', holder: u, freedAt: null });
  while (seats.length < min)
    seats.push({ id: `s${seats.length}`, player: null, scorer: null, bot: '', holder: null, freedAt: null });
  for (const s of seats) s.bot = robotName(seats, names);
  return seats;
}

export const seatOfUser = (seats: CardSeat[], user: string) => seats.find(s => s.player === user) ?? null;

/** The seat a player would take among those a robot plays (`seats`: the ones he may take): his own — the last he held,
 *  nobody seated there since — each time he comes back (during the round he left, its hand and points are still his;
 *  after it, he can't change hands by leaving), else the first no player has held, else the one freed longest ago (the
 *  first in the table's order on a tie); null: none. */
export function seatFor(seats: readonly CardSeat[], user: string): CardSeat | null {
  const free = seats.filter(s => !s.player);
  return (
    free.find(s => s.holder === user) ??
    free.find(s => s.holder === null) ??
    free.reduce<CardSeat | null>((a, s) => (!a || s.freedAt! < a.freedAt! ? s : a), null)
  );
}

/** A player takes a seat a robot plays (seatFor): at once, with the hand in progress; its points become his. */
export function join(
  seats: CardSeat[],
  user: string,
):
  | { seats: CardSeat[]; seat: CardSeat; was: { name: string; owner: string | null; held: string | null } }
  | 'full'
  | 'seated' {
  if (seatOfUser(seats, user)) return 'seated';
  const s = seatFor(seats, user);
  if (!s) return 'full';
  const was = { name: s.bot, owner: s.scorer, held: s.holder };
  const next = seats.map(x => (x.id === s.id ? { ...x, player: user, scorer: user, holder: user } : x));
  return { seats: next, seat: next.find(x => x.id === s.id)!, was };
}

/** A player leaves: a robot plays his seat (a name of `names`); during a round his name and the round's points stay.
 *  The seat remembers him (`holder`: his own when he comes back) and when it was freed (`now`; after any seat freed before, so that two leaves keep their order). */
export function leave(
  seats: CardSeat[],
  user: string,
  inRound: boolean,
  names?: readonly string[],
  now = Date.now(),
): CardSeat[] {
  const freed = Math.max(now, ...seats.map(s => (s.freedAt ?? -1) + 1));
  return seats.map(s =>
    s.player !== user
      ? s
      : inRound
        ? { ...s, player: null, freedAt: freed }
        : { ...s, player: null, scorer: null, bot: robotName(seats, names), freedAt: freed },
  );
}

/** The end of a round: a seat a robot played for a player who left gets a robot's name, nobody's points. */
export function settle(seats: CardSeat[], names?: readonly string[]): { seats: CardSeat[]; freed: string[] } {
  const freed: string[] = [],
    next = seats.map(s => ({ ...s }));
  for (const s of next) {
    if (s.player || !s.scorer) continue;
    freed.push(s.scorer);
    s.scorer = null;
    s.bot = robotName(next, names); // one after the other: two seats freed never get the same name
  }
  return { seats: next, freed };
}

/** Another set of robots' names (the host's choice at a new round): every seat's robot named again from it, no two
 *  alike. */
export function renameBots(seats: CardSeat[], names?: readonly string[]): CardSeat[] {
  const next = seats.map(s => ({ ...s, bot: '' }));
  for (const s of next) s.bot = robotName(next, names);
  return next;
}

/** The number of seats a table of `allowed` sizes keeps for `players` seated when `n` is asked: `n`, or the smallest
 *  size that seats them all (never a player dropped by a setting: openspec fix-seating-order); the largest when none
 *  does. */
export function seatsFor(allowed: readonly number[], players: number, n: number): number {
  if (n >= players) return n;
  return allowed.find(k => k >= players) ?? Math.max(...allowed);
}

/** The table brought to `n` seats out of a round (openspec: fix-seating-order, « Un autre nombre de places »): the
 *  players seated keep their seats; the seats removed are first the neutral robots' — no player has held them since
 *  the table was set —, the last first, then only the robots' keeping a departed player's seat, freed longest ago
 *  first (his memory of it lost); more seats: neutral robots after the last (a name of `names` each). The kept seats
 *  keep their memory (`holder`, `freedAt`) and their order, numbered again (s0, s1…). Never fewer seats than players. */
export function resize(seats: CardSeat[], n: number, names?: readonly string[]): CardSeat[] {
  const next = seats.map(s => ({ ...s }));
  n = Math.max(n, next.filter(s => s.player).length);
  while (next.length > n) {
    let gone = -1;
    for (let i = next.length - 1; i >= 0 && gone < 0; i--) if (!next[i]!.player && next[i]!.holder === null) gone = i;
    if (gone < 0)
      for (const [i, s] of next.entries())
        if (!s.player && (gone < 0 || (s.freedAt ?? 0) < (next[gone]!.freedAt ?? 0))) gone = i;
    next.splice(gone, 1);
  }
  while (next.length < n) {
    const s: CardSeat = { id: '', player: null, scorer: null, bot: '', holder: null, freedAt: null };
    s.bot = robotName(next, names);
    next.push(s);
  }
  return next.map((s, i) => ({ ...s, id: `s${i}` }));
}
