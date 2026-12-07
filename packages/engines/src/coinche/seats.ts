// Coinche seats: the two teams (the seats alternate), the partner and the next seat.
import type { Coinche } from './types.js';

export const team = (c: Pick<Coinche, 'seats'>, s: string) => (c.seats.indexOf(s) % 2) as 0 | 1;
export const next = (c: Pick<Coinche, 'seats'>, s: string, k = 1) => c.seats[(c.seats.indexOf(s) + k) % 4]!;
export const partnerOf = (c: Pick<Coinche, 'seats'>, s: string) => next(c, s, 2);
