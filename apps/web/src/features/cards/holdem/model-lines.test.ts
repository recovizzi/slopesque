// The Hold'em table's seats and lines: the crown, a seat's last move and look, the blinds, the middle's line, the pot,
// the hand's end, the watcher's way in. States come from the engine (a hand dealt, played or moved by hand).
import { describe, expect, test } from 'vitest';
import { Holdem as H } from '@slopesque/engines';
import {
  blinds,
  byPlace,
  handTitle,
  handWho,
  joinText,
  lastAct,
  leaders,
  pileText,
  potName,
  potState,
  seatLook,
  sidePots,
  takes,
  turnedOver,
} from './model';

const cs = (ids: string) => ids.split(' ').map(H.card);
const name = (s: string) => ({ a: 'Léa', b: 'Malo', c: 'Zoé' })[s]!;
/** Three seats a b c, 1 000 chips, blinds 10 / 20: the button is c, a and b post the blinds, c speaks first. */
function table(every = 0) {
  const g = H.newGame(['a', 'b', 'c'], { stack: 1000, every });
  Object.assign(g, { hand: 0, button: 'b', stacks: { a: 1000, b: 1000, c: 1000 } });
  H.dealHand(g);
  g.holes = { a: cs('S2 D7'), b: cs('C3 H9'), c: cs('H14 S14') };
  return g;
}
/** A hand the engine ended: c and a fold, b takes the blinds. */
function folded() {
  const g = table();
  expect(H.act(g, 'c', { act: 'fold' })).toBe(true);
  expect(H.act(g, 'a', { act: 'fold' })).toBe(true);
  return g;
}

describe('the seats', () => {
  test('leaders: the biggest bank is crowned, nobody when all are equal', () => {
    const g = table();
    expect(leaders(g, false).size).toBe(0); // 1 000 each, blinds included
    g.stacks.a = 1490; // plus its small blind: 1 500
    expect([...leaders(g, false)]).toEqual(['a']);
    g.stacks.b = 1480; // plus its big blind in front of it: 1 500 too
    expect([...leaders(g, false)].sort()).toEqual(['a', 'b']);
    g.out.push('a', 'b');
    expect(leaders(g, false).size).toBe(0); // c alone
  });

  test('lastAct: blinds hidden, the words of a move', () => {
    const g = table();
    expect(lastAct(g, 'a')).toBeNull(); // small blind
    expect(lastAct(g, 'b')).toBeNull(); // big blind
    expect(lastAct(g, 'c')).toBeNull(); // not yet spoken
    expect(H.act(g, 'c', { act: 'raise', to: 60 })).toBe(true);
    expect(lastAct(g, 'c')).toEqual({ kind: 'raise', label: 'Relance à 60' });
    expect(H.act(g, 'a', { act: 'fold' })).toBe(true);
    expect(lastAct(g, 'a')).toEqual({ kind: 'fold', label: 'Couché' });
    g.last.b = { act: 'bet', amount: 50 };
    expect(lastAct(g, 'b')).toEqual({ kind: 'bet', label: 'Mise 50' });
    g.last.b = { act: 'allin', amount: 1000 };
    expect(lastAct(g, 'b')!.label).toBe('Tapis');
  });

  test('seatLook: the blinds and the button, its bet and bank, its cards', () => {
    const g = table();
    const fresh = new Set<string>();
    const a = seatLook(g, 'a', false, fresh),
      b = seatLook(g, 'b', false, fresh),
      c = seatLook(g, 'c', false, fresh);
    expect([a.blind, b.blind, c.blind]).toEqual(['PB', 'GB', null]);
    expect([a.dealer, b.dealer, c.dealer]).toEqual([false, false, true]);
    expect([a.bet, a.bank, c.turn, a.turn]).toEqual([10, 990, true, false]);
    expect(c.holes.map(h => h.card?.id)).toEqual(['H14', 'S14']);
    expect(c.actLabel).toBeNull();
    g.out.push('a');
    g.folded.push('b');
    expect([seatLook(g, 'a', false, fresh).holes, seatLook(g, 'b', false, fresh).holes]).toEqual([[], []]);
    g.over = true;
    expect([seatLook(g, 'c', false, fresh).dealer, seatLook(g, 'c', false, fresh).blind]).toEqual([false, null]);
  });
});

describe('the lines of the table', () => {
  test('blinds: going up, the last hand, fixed', () => {
    expect(blinds(table(10))).toEqual({
      text: 'blindes 10 / 20',
      title: 'Blindes 10 / 20 : elles montent dans 10 mains',
    });
    const g = table(10);
    g.hand = 10;
    expect(blinds(g).text).toBe('blindes 10 / 20 (dernière main)');
    expect(blinds(g).title).toBe('Blindes 10 / 20 : elles montent dans 1 main');
    expect(blinds(table(0)).title).toBe('Blindes 10 / 20 (fixes)');
  });

  test('takes: alone, someone else, shared', () => {
    expect(takes(['b'], 300, 'b', name)).toBe('Tu remportes 300');
    expect(takes(['a'], 300, 'b', name)).toBe('Léa remporte 300');
    expect(takes(['a', 'c'], 300, 'b', name)).toBe('Léa et Zoé se partagent 300');
  });

  test('pileText: the street and the bet to match, the cards running out, the game over', () => {
    const g = table();
    expect(pileText(g, 'c', name, false)).toBe(`Avant le flop · mise à suivre ${(20).toLocaleString('fr-FR')}`);
    Object.assign(g, { street: 'flop', current: 0 });
    expect(pileText(g, 'c', name, false)).toBe('Flop');
    g.revealed = true;
    expect(pileText(g, 'c', name, false)).toBe('Tapis : plus personne ne peut miser, les cartes sortent');
    g.over = true;
    expect(pileText(g, 'c', name, false)).toBe('Points : 10 par joueur devancé');
  });

  test('pileText at the end of a hand: folded, or a showdown with its hand', () => {
    const g = folded();
    expect(g.result!.uncontested).toBe(true);
    expect(pileText(g, 'b', name, false)).toBe('Tu remportes 30 : les autres se sont couchés');
    expect(pileText(g, 'a', name, false)).toBe('Malo remporte 30 : les autres se sont couchés');
    expect(pileText(g, 'a', name, true)).toBe('Les autres se sont couchés');
    const s = table();
    s.street = 'showdown';
    s.result = {
      awards: [{ amount: 100, winners: ['a'], hand: 'Paire de Rois', side: 0 }],
      uncontested: false,
      shown: ['a', 'b'],
      best: {},
      won: { a: 100 },
      out: [],
    };
    expect(pileText(s, 'c', name, false)).toBe('Léa remporte 100 avec paire de Rois');
    expect(pileText(s, 'c', name, true)).toBe('Abattage : les mains sont retournées');
  });
});

describe('the pot', () => {
  test('potState: the past rounds, the total, the side pots of an all-in for less', () => {
    const g = table();
    expect(potState(g, false)).toEqual({ chips: 0, total: 30, side: 0 }); // the blinds are still in front of a and b
    g.bets = {};
    expect(potState(g, false)).toEqual({ chips: 30, total: 30, side: 0 });
    g.stacks.c = 0;
    g.paid.c = 15; // c is all-in for less than the others
    expect(potState(g, false).side).toBe(1);
    expect(potState(g, true).side).toBe(0);
  });

  test('potState while the pots are paid: what the awards hold', () => {
    const g = folded();
    expect(potState(g, true)).toEqual({ chips: 30, total: 30, side: 0 });
  });

  test('side pots and pot names', () => {
    expect([sidePots(1), sidePots(2)]).toEqual(['dont 1 pot annexe', 'dont 2 pots annexes']);
    expect(potName(0, 3)).toBe('pot principal');
    expect(potName(1, 2)).toBe('pot annexe');
    expect(potName(2, 3)).toBe('pot annexe 2');
  });
});

describe('the end of a hand and of the game', () => {
  test('handTitle and handWho', () => {
    const g = folded();
    const aw = (side: number, winners: string[]): H.Award => ({ amount: 90, winners, hand: 'Paire', side });
    expect(handTitle(g.result!, g.result!.awards[0]!, 1)).toBe('Les autres se sont couchés');
    const r = { ...g.result!, uncontested: false };
    expect(handTitle(r, aw(0, ['a']), 1)).toBe('Abattage');
    expect(handTitle(r, aw(0, ['a']), 2)).toBe('Pot principal');
    expect(handTitle(r, aw(1, ['a']), 2)).toBe('Pot annexe');
    expect(handTitle(r, aw(2, ['a']), 3)).toBe('Pot annexe 2');
    expect(handWho(aw(0, ['a']), 'a', name)).toBe('Tu remportes');
    expect(handWho(aw(0, ['b']), 'a', name)).toBe('Malo remporte');
    expect(handWho(aw(0, ['b', 'c']), 'a', name)).toBe('Malo et Zoé se partagent');
  });

  test('byPlace: the winner first', () => {
    const g = table();
    g.places = { c: 1, a: 3, b: 2 };
    expect(byPlace(g)).toEqual(['c', 'b', 'a']);
    expect(g.seats).toEqual(['a', 'b', 'c']); // the table's order is untouched
  });
});

describe('the watcher', () => {
  const seats = (o: Partial<Parameters<typeof joinText>[0]>) => ({
    free: 0,
    total: 3,
    mine: false,
    hand: false,
    takes: 'Zoé',
    full: false,
    waits: false,
    ...o,
  });

  test("joinText: my seat back, a robot's, none left", () => {
    expect(joinText(seats({ mine: true, free: 1 }))).toEqual({
      label: 'Reprendre ma place',
      why: "Personne ne s'est assis à ta place depuis que tu l'as quittée : reprends-la avec ses jetons.",
    });
    expect(joinText(seats({ free: 1 }))).toEqual({
      label: 'Prendre la place de Zoé',
      why: '1 place en jeu est jouée par un robot : prends-en une, avec ses jetons ; ta place à la fin de la partie te donne des points.',
    });
    expect(joinText(seats({ free: 2 })).why).toContain('2 places en jeu sont jouées par un robot');
    expect(joinText(seats({}))).toEqual({
      label: 'Rejoindre la partie',
      why: 'Toutes les places en jeu sont prises par des joueurs.',
    });
  });

  test("turnedOver: only the others' cards, only in the same hand", () => {
    const back = { r: 0 },
      up = { r: 14 };
    const before = { hand: 3, startedAt: 1, holes: { a: [back, back], b: [back, back], c: [up, up] } };
    const after = { hand: 3, startedAt: 1, holes: { a: [up, back], b: [up, up], c: [up, up] } };
    expect([...turnedOver(before, after, 'a')].sort()).toEqual(['b:0', 'b:1']); // not mine, not already up
    expect([...turnedOver(before, after, undefined)].sort()).toEqual(['a:0', 'b:0', 'b:1']);
    expect(turnedOver(before, { ...after, hand: 4 }, 'a').size).toBe(0);
    expect(turnedOver(before, { ...after, startedAt: 2 }, 'a').size).toBe(0);
    expect(turnedOver(null, after, 'a').size).toBe(0);
  });
});
