// The card table's pure logic: who plays a seat, the pills' columns, my hand's fan, the clock.
import { describe, expect, test } from 'vitest';
import type { CardSeatView, CardsView, MemberView } from '@slopesque/shared';
import {
  fanOf,
  handAngle,
  joinLabel,
  joinSeats,
  joinWhy,
  lateOf,
  paidWho,
  plural,
  pluralS,
  waitNote,
  preDealTitle,
  ROBOT_COLOR,
  seatCols,
  seatsAround,
  seatWho,
} from './model';

const member = (id: string, name: string, hue: number, photo: string | null = null): MemberView => ({
  id,
  name,
  hue,
  photo,
  presence: 'here',
  awaySince: null,
  playing: true,
  scores: {},
  credit: 0,
  joinedAt: 0,
});
const members = new Map([member('u1', 'Léa', 222, 'https://x/léa.png'), member('u2', 'Hugo', 12)].map(m => [m.id, m]));
const seats: CardSeatView[] = [
  { id: 's1', player: 'u1', scorer: 'u1', bot: 'Pépin', holder: 'u1', freedAt: null },
  { id: 's2', player: null, scorer: 'u2', bot: 'Zinzin', holder: 'u2', freedAt: 5 }, // Hugo left: a robot plays his seat
  { id: 's3', player: null, scorer: null, bot: 'Biscotte', holder: null, freedAt: null }, // a robot from the start
];

describe('seatWho', () => {
  const who = seatWho(seats, members, 'u1');
  test('me: « Toi », my colour and my photo', () => {
    expect(who('s1')).toEqual({
      name: 'Toi',
      hue: 222,
      color: 'hsl(222 58% 50%)',
      bot: false,
      photo: 'https://x/léa.png',
    });
  });
  test('a player who left: his name and colour, a robot plays, no photo', () => {
    expect(who('s2')).toEqual({ name: 'Hugo', hue: 12, color: 'hsl(12 58% 50%)', bot: true, photo: null });
  });
  test('a robot from the start: its name, the grey', () => {
    expect(who('s3')).toEqual({ name: 'Biscotte', hue: null, color: ROBOT_COLOR, bot: true, photo: null });
  });
  test('an unknown seat', () => expect(who('zz').name).toBe('?'));
  test("someone else's view: Léa by her name", () => expect(seatWho(seats, members, 'u2')('s1').name).toBe('Léa'));
});

describe('lateOf', () => {
  test("the late seat's turn length and vote; every other seat: on time", () => {
    const late = { seat: 's1', secs: 31, vote: true };
    expect(lateOf(late, 's1')).toEqual({ lateSecs: 31, lateVote: true });
    expect(lateOf(late, 's2')).toEqual({ lateSecs: null, lateVote: false });
    expect(lateOf(null, 's1')).toEqual({ lateSecs: null, lateVote: false });
  });
});

describe('paidWho', () => {
  const who = seatWho(seats, members, 'u1');
  const paid = paidWho({ s1: 'u1', s2: 'u2', s3: null }, members, 'u1', who);
  test('the points went to a player (me, or one who left)', () => {
    expect(paid('s1')).toMatchObject({ name: 'Toi', bot: false });
    expect(paid('s2')).toMatchObject({ name: 'Hugo', hue: 12, bot: false });
  });
  test('a robot: no points', () => expect(paid('s3')).toMatchObject({ name: 'Biscotte', bot: true }));
});

describe('the pills around me, in the direction of play (fix-seating-order)', () => {
  const table = ['s0', 's1', 's2', 's3', 's4'];
  test.each([
    ['s0', 'left', ['s1', 's2', 's3', 's4']],
    ['s2', 'left', ['s3', 's4', 's0', 's1']],
    ['s4', 'left', ['s0', 's1', 's2', 's3']],
    ['', 'left', table], // watching: as if seated just before the first seat
    ['s0', 'right', ['s4', 's3', 's2', 's1']], // the seat after mine on the right
    ['s2', 'right', ['s1', 's0', 's4', 's3']],
    ['s4', 'right', ['s3', 's2', 's1', 's0']],
    ['', 'right', ['s4', 's3', 's2', 's1', 's0']],
  ] as const)('me at %j, played to the %s: %j, left to right', (me, dir, want) =>
    expect(seatsAround(table, me, dir)).toEqual(want),
  );
  test("a game's own order (the Tarot's, from the first to speak): the same pills, deal after deal", () => {
    const deals = [0, 1, 2, 3, 4].map(k => [...table.slice(k), ...table.slice(0, k)]);
    for (const order of deals) expect(seatsAround(order, 's2', 'right')).toEqual(['s1', 's0', 's4', 's3']);
  });
});

describe('the watcher’s button names the seat the server gives (fix-seating-order, « Prendre une place »)', () => {
  const free = (id: string, bot: string, freedAt: number | null, holder: string | null = null): CardSeatView => ({
    id,
    player: null,
    scorer: null,
    bot,
    holder: freedAt === null ? null : (holder ?? 'u7'),
    freedAt,
  });
  const taken: CardSeatView = { id: 's0', player: 'u9', scorer: 'u9', bot: 'Pépin', holder: 'u9', freedAt: null };
  const who = (id: string) => ({ name: id, color: ROBOT_COLOR, hue: null, bot: true, photo: null });
  test.each([
    ['a seat never held first', [taken, free('s1', 'a', 30), free('s2', 'b', null)], 'u1', 'Prendre la place de s2'],
    [
      'else the one freed longest ago',
      [taken, free('s1', 'a', 30), free('s2', 'b', 10)],
      'u1',
      'Prendre la place de s2',
    ],
    [
      'my own, the last I held, each time I come back',
      [free('s1', 'a', 30, 'u1'), free('s2', 'b', null)],
      'u1',
      'Reprendre ma place',
    ],
    [
      'another one held it since: the rule',
      [free('s1', 'a', 30, 'u2'), free('s2', 'b', 10)],
      'u1',
      'Prendre la place de s2',
    ],
    ['a full table', [taken], 'u1', 'Table complète (1/1)'],
    ['no robot’s seat: wait for one', [taken], 'u1', 'Attendre une place'],
  ])('%s', (_, seats, me, label) =>
    expect(joinLabel(joinSeats(seats, me, who, label.startsWith('Table')))).toBe(label),
  );
  test('the Hold’em: no waiting, « Rejoindre la partie » (the server says the table is full)', () =>
    expect(joinLabel(joinSeats([taken], 'u1', who, false, false))).toBe('Rejoindre la partie'));
});

describe('why the watcher’s button says it, in a game’s words (the Tarot, the Coinche: « donne »)', () => {
  const s = { free: 1, total: 4, mine: false, hand: false, takes: 'Pépin', full: false, waits: true };
  const coinche = { round: 'donne', points: 'les points de son équipe' };
  test('a robot’s seat: now, or at the next deal', () => {
    expect(joinWhy(s, false, coinche)).toBe(
      '1 place sur 4 est jouée par un robot : prends-en une, tu joues sa main tout de suite et les points de son équipe deviennent les tiens.',
    );
    expect(joinWhy({ ...s, free: 2 }, true, { round: 'donne', points: 'ses points' })).toBe(
      '2 places sur 4 sont jouées par un robot : prends-en une, tu joues sa main à la prochaine donne et ses points deviennent les tiens.',
    );
  });
  test('my own seat back, or none left', () => {
    expect(joinWhy({ ...s, mine: true, hand: true }, false, coinche)).toBe(
      'Un robot joue ta main depuis que tu as quitté la table : reprends-la, les points de la donne restent les tiens.',
    );
    expect(joinWhy({ ...s, free: 0 }, false, coinche)).toBe(
      "Les 4 places sont prises par des joueurs : attends une place, tu t'assiéras à une prochaine donne.",
    );
  });
});

describe('my wait for a seat (fix-seating-order, « Une table complète : attendre une place »)', () => {
  const player = (id: string): CardSeatView => ({
    id,
    player: id,
    scorer: id,
    bot: 'Pépin',
    holder: id,
    freedAt: null,
  });
  const robot = (id: string): CardSeatView => ({ ...player(id), player: null, scorer: null, holder: 'u8', freedAt: 3 });
  const at = (game: CardsView['game'], seats: CardSeatView[], waiting: string[]) => ({ game, seats, waiting });
  test.each([
    ['not waiting', at('tdc', [player('a')], []), true, null],
    [
      'Trou du cul, a seat to add: the next round',
      at('tdc', [player('a'), player('b'), player('c')], ['me']),
      true,
      "Tu attends une place : tu t'assiéras à la manche suivante.",
    ],
    [
      'Tarot at 5, the second waiting, one seat freed: the deal after a player leaves',
      at('tarot', ['a', 'b', 'c', 'd'].map(player).concat(robot('e')), ['u2', 'me']),
      true,
      "Tu attends une place : la table est complète (5 places au plus) ; tu t'assiéras à la donne qui suit le départ d'un joueur.",
    ],
    [
      'Tarot at 5, the first waiting, one seat freed: the next deal',
      at('tarot', ['a', 'b', 'c', 'd'].map(player).concat(robot('e')), ['me', 'u2']),
      true,
      "Tu attends une place : tu t'assiéras à la donne suivante.",
    ],
    [
      'before the first deal (only at the most): as soon as a player leaves',
      at('coinche', ['a', 'b', 'c', 'd'].map(player), ['me']),
      false,
      "Tu attends une place : la table est complète (4 places au plus) ; tu t'assiéras dès qu'un joueur la quitte.",
    ],
  ] as const)('%s', (_, c, dealt, want) => expect(waitNote({ ...c, waiting: [...c.waiting] }, 'me', dealt)).toBe(want));
});

test('seatCols: one row up to 4 pills, else two', () => {
  expect([0, 1, 2, 3, 4, 5, 6, 7].map(seatCols)).toEqual([1, 1, 2, 3, 4, 3, 3, 4]);
});

describe('the fan', () => {
  test('one card: no angle', () => expect(fanOf(1, 600, 58, 82)).toEqual({ r: 656, step: 0 }));
  test('a wide hand: 0.06 rad between two cards at most', () => expect(fanOf(5, 2000, 58, 82).step).toBe(0.06));
  test('a flat arc: the outer cards rise 34 px at most', () => {
    const { r, step } = fanOf(18, 2000, 58, 82);
    expect(r * (1 - Math.cos((step * 17) / 2))).toBeCloseTo(34, 5);
  });
  test('a narrow hand: the outer cards stay inside', () => {
    const { r, step } = fanOf(18, 300, 48, 68),
      edge = Math.sin((step * 17) / 2) * (r + 68 / 2);
    expect(edge).toBeCloseTo(300 / 2 - 48 / 2 - 4, 5);
  });
  test('the angles, centred, as --a takes them', () => {
    expect([0, 1, 2].map(i => handAngle(i, 3, 0.05))).toEqual(['-0.0500', '0.0000', '0.0500']);
  });
});

test('plural', () => {
  expect(plural(1, 'joueur')).toBe('1 joueur');
  expect(plural(3, 'place')).toBe('3 places');
  expect(plural(0, 'pli')).toBe('0 pli');
  expect(`annexe${pluralS(2)}`).toBe('annexes');
  expect(pluralS(1)).toBe('');
});

test('preDealTitle: the game and its seats', () => {
  const s: CardsView['settings'] = {
    ...{ tdc: 5, tarot: 4, holdem: 6, coinche: 4 },
    ...{ bots: 'moyen', dealMode: 'random', holdemRules: { stack: 1000, every: 10 }, coincheTarget: 1000 },
    look: { trumps: null, back: null, bots: null },
  };
  expect(['tdc', 'tarot', 'holdem', 'coinche'].map(g => preDealTitle(g as 'tdc', s))).toEqual([
    'Trou du cul à 5',
    'Tarot à 4',
    "Texas Hold'em à 6",
    'Coinche, 2 contre 2',
  ]);
});
