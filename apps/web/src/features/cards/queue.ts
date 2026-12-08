// What the table's queue of views (useCardsQueue) lends a game's own steps (holdem/holdem-step.tsx,
// coinche/coinche-step.tsx): the names in a view, the announcements over the table, the view shown.
import type { ReactElement, ReactNode, RefObject } from 'react';
import type { CardsView } from '@slopesque/shared';

export interface QueueTools {
  /** My account. */
  me: string;
  /** A seat's name in a view (« Toi » for me). */
  nameIn: (v: CardsView) => (seat: string) => string;
  /** An announcement over the table (a new one each time: its animation replays). */
  said: (n: ReactNode) => ReactElement;
  /** Said, the table waiting. */
  hold: (a: ReactElement, ms: number) => Promise<void>;
  /** Said a moment while the table goes on. */
  flash: (a: ReactElement, ms: number) => void;
  setAnnounce: (a: ReactElement | null) => void;
  show: (v: CardsView) => void;
  /** The Hold'em's pot being paid (the banks without it). */
  setPay: (on: boolean) => void;
  /** The pieces on their way, hidden at their place until they land. */
  hideSel: RefObject<Set<string>>;
}

/** My seat in a view ('' : watching). */
export const seatOf = (v: CardsView, me: string) => v.seats.find(x => x.player === me)?.id ?? '';
