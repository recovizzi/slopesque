// The Propositions' pure rules (openspec: add-proposals-app): what a player may know of a proposition's crowns (rule 4:
// the others' average only once he rated it), the average of the export, and the two orders of the list. Ratings are
// per account: `who` is the account's id (MemberView.id), as everywhere in the rooms.

/** The most crowns' tenths a player gives: 10 (five crowns by half-crowns); 0 is allowed. */
export const RATING_MAX = 10;

/** A player's rating: a whole number from 0 to RATING_MAX. */
export const isRatingValue = (v: unknown): v is number =>
  Number.isInteger(v) && (v as number) >= 0 && (v as number) <= RATING_MAX;

/** One player's rating of one proposition. */
export interface RatingValue {
  who: string;
  value: number;
}

/** What a player may see of a proposition's ratings. `count` (everyone's, mine included) is always sent; the rest
 *  only once `me` rated it: `mine` (null: not yet), `others` the average of the other players' values (null: not
 *  rated by me, or nobody else did) and `othersCount` their number (null: not rated by me; 0: I am the only one). */
export interface Rating {
  count: number;
  mine: number | null;
  others: number | null;
  othersCount: number | null;
}

/** The ratings of a proposition as `me` may see them (rule 4: nothing of the others' values before my own rating). */
export function ratingOf(values: ReadonlyArray<RatingValue>, me: string): Rating {
  const mine = values.find(v => v.who === me)?.value ?? null;
  if (mine === null) return { count: values.length, mine: null, others: null, othersCount: null };
  const others = values.filter(v => v.who !== me);
  return {
    count: values.length,
    mine,
    others: others.length ? sum(others) / others.length : null,
    othersCount: others.length,
  };
}

const sum = (values: ReadonlyArray<{ value: number }>) => values.reduce((n, v) => n + v.value, 0);

/** The average of every value (null without any): the export's, whoever rated (openspec: decision 11, the one
 *  deliberate exception to rule 4). */
export const averageOf = (values: ReadonlyArray<{ value: number }>): number | null =>
  values.length ? sum(values) / values.length : null;

/** What the two orders read of a card. */
export interface OrderedCard {
  id: number;
  at: number;
  rating: Rating;
}

/** « Par date »: the most recent first (a tie: the latest id). */
export const dateOrder = <T extends OrderedCard>(cards: readonly T[]): T[] =>
  [...cards].sort((a, b) => b.at - a.at || b.id - a.id);

/** The average of every rating, the card's rater included: only known to one who rated (the others' sum is whole
 *  numbers, so it is rebuilt exactly from their average). */
function allAverage(r: Rating): number {
  const others = r.others === null ? 0 : Math.round(r.others * (r.othersCount ?? 0));
  return (others + (r.mine ?? 0)) / (r.count || 1);
}

/** « Par couronnes »: `rated` first, the ones `me` rated, by the average of all ratings descending (a tie: more
 *  ratings, then the more recent); then `unrated`, the ones not yet rated by me, by date — an order never betrays an
 *  average still hidden. */
export function crownsOrder<T extends OrderedCard>(cards: readonly T[]): { rated: T[]; unrated: T[] } {
  const rated = cards.filter(c => c.rating.mine !== null);
  const unrated = cards.filter(c => c.rating.mine === null);
  rated.sort(
    (a, b) =>
      allAverage(b.rating) - allAverage(a.rating) || b.rating.count - a.rating.count || b.at - a.at || b.id - a.id,
  );
  return { rated, unrated: dateOrder(unrated) };
}
