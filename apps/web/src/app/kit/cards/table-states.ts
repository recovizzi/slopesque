// The ?kit page's whole tables at a deal's end and with tricks seen again (cards/TableLayers.tsx): fixed seats, fixed
// results, fixed tricks, no deal kept from the engines' constructors (every field drawn is set here) — the same pixels
// at every run. Me (« Toi »), a player (Léa) and robots (grey, their icon).
import { Coinche as CO, Holdem as H, hueColor, Tarot as TA, Tdc as T } from '@slopesque/engines';
import type { Seated, WhoOf } from '../../../features/cards/model';
import { ROBOT_COLOR } from '../../../features/cards/model';
import type { NextDeal } from '../../../features/cards/coinche/model';

const human = (name: string, hue: number): Seated => ({
  name,
  hue,
  color: hueColor(hue),
  bot: false,
  photo: null,
  user: null,
});
const robot = (name: string): Seated => ({ name, hue: null, color: ROBOT_COLOR, bot: true, photo: null, user: null });
const SEATS: Record<string, Seated> = {
  me: human('Toi', 222),
  p1: human('Léa', 12),
  p2: robot('Biscotte'),
  p3: robot('Pépin'),
  p4: robot('Nougat'),
};
export const kitWho: WhoOf = id => SEATS[id]!;
/** The clock of a table that starts in the future: « 00:00 » at every run. */
const LATER = 8.64e15;

const TD = new Map(TA.deck().map(c => [c.id, c]));
const tcards = (ids: string) => ids.split(' ').map(id => ({ ...TD.get(id)! }));
/** A seat's won tricks, as played (four cards, by these seats in turn). */
const tricks = (by: string[], ...ts: string[]) =>
  ts.map(ids => tcards(ids).map((card, k) => ({ by: by[k % by.length]!, card })));

function tarotBase(seats: string[]): TA.Tarot {
  const t = TA.deal(seats, null);
  return {
    ...t,
    hands: Object.fromEntries(seats.map(id => [id, []])),
    chien: [],
    shownChien: [],
    ecart: [],
    trick: [],
    lastTrick: [],
    won: Object.fromEntries(seats.map(id => [id, []])),
    tricks: Object.fromEntries(seats.map(id => [id, []])),
    bids: Object.fromEntries(seats.map(id => [id, 'pass'])),
    handfuls: {},
    started: [...seats],
    winners: [],
    deal: 2,
    startedAt: LATER,
    note: '',
  };
}

/** At 5, Pépin (a robot) took a Garde, Léa his partner; they fall by 7 (44,5 for 51). */
export function tarotDone(): TA.Tarot {
  const seats = ['me', 'p1', 'p2', 'p3', 'p4'],
    t = tarotBase(seats);
  const count = { me: 3, p1: 4, p2: 2, p3: 3, p4: 3 } as Record<string, number>;
  for (const id of seats) t.tricks[id] = tricks(seats, ...Array.from({ length: count[id]! }, () => 'S2 S3 S4 S5 S6'));
  const result = {
    taker: 'p3',
    partner: 'p1',
    bid: 'garde',
    bouts: 1,
    need: 51,
    made: 44.5,
    won: false,
    petit: null,
    handfuls: 0,
    chelem: 0,
  } as const;
  const score = TA.scoreSteps(result).score,
    shares = TA.markShares(5, true);
  return {
    ...t,
    phase: 'done',
    turn: null,
    taker: 'p3',
    bid: 'garde',
    called: { ...TD.get('H14')! },
    partner: 'p1',
    revealed: true,
    bids: { me: 'pass', p1: 'prise', p2: 'pass', p3: 'garde', p4: 'pass' },
    result: {
      ...result,
      score,
      marks: Object.fromEntries(
        seats.map(id => [id, (id === 'p3' ? shares.taker : id === 'p1' ? shares.partner : shares.defender) * score]),
      ),
    },
  };
}

/** At 4, in play: Biscotte's four tricks, seen again (his pill hovered). */
export function tarotTricks(): TA.Tarot {
  const seats = ['me', 'p1', 'p2', 'p3'],
    t = tarotBase(seats);
  t.hands.me = tcards('S3 S7 S10 H1 H5 D2 D9 C4 C8 T6 T8 T13');
  t.tricks.p2 = tricks(seats, 'H14 H3 H9 H12', 'T21 T4 T2 T11', 'S13 S1 S8 T7', 'D14 D4 D6 D11');
  t.tricks.me = tricks(seats, 'C14 C2 C5 C13');
  t.tricks.p1 = tricks(seats, 'T19 T10 T9 T3');
  return { ...t, phase: 'play', taker: 'p1', bid: 'garde', turn: 'me', lastWinner: 'p2' };
}

const CD = (ids: string) => ids.split(' ').map(CO.card);
function coincheBase(): CO.Coinche {
  const seats = ['me', 'p1', 'p2', 'p3'],
    g = CO.newGame(seats);
  const by = (ids: string, first: number) => CD(ids).map((card, k) => ({ by: seats[(first + k) % 4]!, card }));
  return {
    ...g,
    dealer: 'p3',
    hands: Object.fromEntries(seats.map(id => [id, []])),
    speeches: [],
    contract: { by: 'me', value: 100, suit: 'H', mult: 1 },
    trick: [],
    tricks: {
      me: [by('H11 H7 H8 H13', 0), by('S14 S7 S8 S13', 0)],
      p1: [by('D14 D7 D8 D10', 1), by('C14 C7 C8 C10', 1)],
      p2: [by('H9 H12 H14 H10', 2)],
      p3: [by('S10 S12 S11 S9', 3), by('D9 D11 D12 D13', 3), by('C9 C11 C12 C13', 3)],
    },
    winners: ['me', 'p1', 'p2', 'p3', 'me', 'p1', 'p3', 'p3'],
    lastTrick: by('C9 C11 C12 C13', 3),
    lastWinner: 'p3',
    belote: { by: null, said: 0 },
    deal: 1,
    startedAt: LATER,
  };
}

/** We fell 100 ♥ (98 for 100): the defence scores 260; the next deal waited for (its countdown at 0). */
export function coincheDone(): { g: CO.Coinche; next: NextDeal } {
  const g = coincheBase(),
    r = { attack: 0, contract: g.contract!, points: [98, 64], belote: null, made: false } as const;
  const parts = CO.scoreParts({ ...r, points: [...r.points] }),
    score = parts.map(ps => ps.reduce((n, p) => n + p.value, 0)) as [number, number];
  return {
    g: {
      ...g,
      phase: 'done',
      turn: null,
      result: { ...r, points: [98, 64], score, capot: null },
      scores: score,
      history: [{ deal: 1, contract: g.contract, score }],
    },
    next: { at: 0, ready: ['p1'], waiting: ['me', 'p1'] },
  };
}

/** In play: Pépin took the last trick, seen again (his pile hovered). */
export function coincheTricks(): CO.Coinche {
  return { ...coincheBase(), phase: 'play', turn: 'p3', hands: { me: CD('S9 D7 C10'), p1: [], p2: [], p3: [] } };
}

/** The game over after 12 hands: me first, then Léa, the robots. */
export function holdemDone(): H.Holdem {
  const seats = ['me', 'p1', 'p2', 'p3'],
    g = H.newGame(seats, undefined, LATER);
  return {
    ...g,
    over: true,
    hand: 12,
    stacks: { me: 4000, p1: 0, p2: 0, p3: 0 },
    out: ['p3', 'p2', 'p1'],
    places: { me: 1, p1: 2, p2: 3, p3: 4 },
    holes: {},
    board: [],
    inHand: [],
    bets: {},
    paid: {},
    last: {},
    log: [],
    turn: null,
    result: null,
    button: null,
    sbSeat: null,
    bbSeat: null,
  };
}

/** Round 3 over: me Président, Léa Vice-président, the robots after. */
export function tdcDone(): T.Tdc {
  const seats = ['me', 'p1', 'p2', 'p3'],
    t = T.deal(seats, null, id => kitWho(id).name);
  return {
    ...t,
    hands: Object.fromEntries(seats.map(id => [id, []])),
    trick: [],
    lastTrick: [],
    turn: null,
    passed: [],
    out: ['me', 'p1', 'p2', 'p3'],
    roles: { me: 'president', p1: 'vice', p2: 'vtdc', p3: 'tdc' },
    round: 3,
    startedAt: LATER,
    exchanges: [],
  };
}
