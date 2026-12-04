// A card table's seats (openspec: card-games, Regarder, rejoindre ou quitter une table). The engine plays seats (s0,
// s1…): a player sits there, or a robot plays it. The round's points go to the last player who sat there during the
// round; a seat left mid-round keeps its player's name (with the robot icon) until the round ends, then a robot's name.
// Which seat a player takes (openspec: fix-seating-order, « Prendre une place »): his own while a robot plays it for
// him, else one no player has held since the table was set, else the one freed longest ago (`freed`).
export interface CardSeat {
  id: string;
  user: string | null; // the player sitting there now; null: a robot plays the seat
  credit: string | null; // who gets this round's points
  bot: string; // the robot's name
  /** When a player last left it (ms, the table's clock), since the table was set; null: no player has held it. */
  freed: number | null;
}

const ROBOT_NAMES = [
  'Boulon',
  'Biscotte',
  'Pixel',
  'Nougat',
  'Gaston',
  'Clafoutis',
  'Pépin',
  'Tic-Tac',
  'Zinzin',
  'Grelot',
];
function robotName(seats: CardSeat[]) {
  const free = ROBOT_NAMES.filter(n => !seats.some(s => s.bot === n));
  return free[crypto.getRandomValues(new Uint32Array(1))[0]! % Math.max(1, free.length)] ?? 'Robot';
}

/** The seats of a new table: the players who play, then robots up to `min`. */
export function seatTable(players: string[], min = 3): CardSeat[] {
  const seats: CardSeat[] = [];
  for (const [i, u] of players.entries()) seats.push({ id: `s${i}`, user: u, credit: u, bot: '', freed: null });
  while (seats.length < min) seats.push({ id: `s${seats.length}`, user: null, credit: null, bot: '', freed: null });
  for (const s of seats) s.bot = robotName(seats);
  return seats;
}

export const seatOfUser = (seats: CardSeat[], user: string) => seats.find(s => s.user === user) ?? null;

/** The seat a player would take among those a robot plays (`seats`: the ones he may take): his own while a robot
 *  plays it for him (this round's points are still his), else the first no player has held, else the one freed
 *  longest ago (the first in the table's order on a tie); null: none. */
export function seatFor(seats: readonly CardSeat[], user: string): CardSeat | null {
  const free = seats.filter(s => !s.user);
  return (
    free.find(s => s.credit === user) ??
    free.find(s => s.freed === null) ??
    free.reduce<CardSeat | null>((a, s) => (!a || s.freed! < a.freed! ? s : a), null)
  );
}

/** A player takes a seat a robot plays (seatFor): at once, with the hand in progress; its points become his. */
export function join(
  seats: CardSeat[],
  user: string,
): { seats: CardSeat[]; seat: CardSeat; was: { name: string; owner: string | null } } | 'full' | 'seated' {
  if (seatOfUser(seats, user)) return 'seated';
  const s = seatFor(seats, user);
  if (!s) return 'full';
  const was = { name: s.bot, owner: s.credit };
  const next = seats.map(x => (x.id === s.id ? { ...x, user, credit: user } : x));
  return { seats: next, seat: next.find(x => x.id === s.id)!, was };
}

/** A player leaves: a robot plays his seat; during a round his name and the round's points stay. The seat remembers
 *  when it was freed (`now`; after any seat freed before, so that two leaves keep their order). */
export function leave(seats: CardSeat[], user: string, inRound: boolean, now = Date.now()): CardSeat[] {
  const freed = Math.max(now, ...seats.map(s => (s.freed ?? -1) + 1));
  return seats.map(s =>
    s.user !== user
      ? s
      : inRound
        ? { ...s, user: null, freed }
        : { ...s, user: null, credit: null, bot: robotName(seats), freed },
  );
}

/** The end of a round: a seat a robot played for a player who left gets a robot's name, nobody's points. */
export function settle(seats: CardSeat[]): { seats: CardSeat[]; freed: string[] } {
  const freed: string[] = [];
  const next = seats.map(s => {
    if (s.user || !s.credit) return s;
    freed.push(s.credit);
    return { ...s, credit: null, bot: robotName(seats) };
  });
  return { seats: next, freed };
}
