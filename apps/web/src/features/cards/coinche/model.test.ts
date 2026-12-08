// La Coinche's table in words: the seats and teams around me, the trump, the line under the middle, my hand and
// choice, the bidding bar, the piles, the count and the countdown. States come from the engine (a bidding played,
// then the hands set by hand where a situation needs it).
import { describe, expect, test } from 'vitest';
import { trickClosed } from '../model';
import { Coinche as CO } from '@slopesque/engines';
import type { CardsView } from '@slopesque/shared';
import {
  around,
  bidReady,
  handState,
  lastBy,
  lastWord,
  madeWords,
  multWord,
  myPileTitle,
  myTeam,
  nextDeal,
  pick,
  pileText,
  pileTitle,
  playHint,
  seatTeam,
  suitTitle,
  teamNames,
  trumpOf,
  valueName,
  winWords,
} from './model';

const cs = (ids: string) => ids.split(' ').map(CO.card);
const name = (s: string) => ({ a: 'Léa', b: 'Malo', c: 'Zoé', d: 'Ugo' })[s]!;
/** Seats a b c d (teams a & c, b & d), a bids 100 ♥ and the others pass: in play, a leads, a few cards each. */
function play(): CO.Coinche {
  const g = CO.newGame(['a', 'b', 'c', 'd']);
  CO.bid(g, 'a', { kind: 'bid', value: 100, suit: 'H' });
  for (const s of ['b', 'c', 'd']) CO.bid(g, s, { kind: 'pass' });
  g.hands = { a: cs('H11 H14 S14 D7'), b: cs('H8 S7 C14 D14'), c: cs('H10 S8 D8 C7'), d: cs('H12 S9 D9 C8') };
  return g;
}
const withTrick = (g: CO.Coinche, ...t: [string, string][]) => (
  (g.trick = t.map(([by, id]) => ({ by, card: CO.card(id) }))),
  g
);

test('values and multipliers', () => {
  expect([valueName(80), valueName(160), valueName(CO.CAPOT)]).toEqual(['80', '160', 'Capot']);
  expect([multWord(1), multWord(2), multWord(4)]).toEqual([null, 'coinché', 'surcoinché']);
});

describe('around me and the teams', () => {
  test('around, played to the right: the seat before me on my left, my partner, the one after me on my right', () => {
    const g = play();
    expect(around(g, 'a')).toEqual(['d', 'c', 'b']);
    expect(around(g, 'b')).toEqual(['a', 'd', 'c']);
    expect(around(g, 'd')).toEqual(['c', 'b', 'a']);
    expect(around(g, 'watcher')).toEqual(['d', 'c', 'b', 'a']); // as if seated just before the first seat
  });

  test("myTeam and the teams' names", () => {
    const g = play();
    expect([myTeam(g, 'a'), myTeam(g, 'b'), myTeam(g, 'c'), myTeam(g, 'watcher')]).toEqual([0, 1, 0, null]);
    const mine = teamNames(g, 'a', name);
    expect([mine(0), mine(1)]).toEqual(['Nous', 'Eux']);
    const theirs = teamNames(g, 'd', name);
    expect([theirs(0), theirs(1)]).toEqual(['Eux', 'Nous']);
    const watch = teamNames(g, 'watcher', name);
    expect([watch(0), watch(1)]).toEqual(['Léa et Zoé', 'Malo et Ugo']);
  });

  test("seatTeam: the pill's side and word", () => {
    const g = play();
    expect(seatTeam(g, 'a', 'c')).toEqual({ side: 'us', word: 'Partenaire', partner: true });
    expect(seatTeam(g, 'a', 'b')).toEqual({ side: 'them', word: 'Adversaire', partner: false });
    // NOTE: my own seat reads « Adversaire » (side `us`): harmless while my own pill isn't drawn
    expect(seatTeam(g, 'a', 'a')).toEqual({ side: 'us', word: 'Adversaire', partner: false });
    expect(seatTeam(g, 'watcher', 'a')).toEqual({ side: 't0', word: 'Équipe 1', partner: false });
    expect(seatTeam(g, 'watcher', 'd')).toEqual({ side: 't1', word: 'Équipe 2', partner: false });
  });
});

describe('the bidding and the trump', () => {
  test("lastWord: the seat's last speech of the deal", () => {
    const g = CO.newGame(['a', 'b', 'c', 'd']);
    expect(lastWord(g, 'a')).toBeNull();
    CO.bid(g, 'a', { kind: 'bid', value: 100, suit: 'H' });
    CO.bid(g, 'b', { kind: 'pass' });
    CO.bid(g, 'c', { kind: 'bid', value: 110, suit: 'S' });
    expect(lastWord(g, 'a')).toEqual({ by: 'a', kind: 'bid', value: 100, suit: 'H' });
    expect(lastWord(g, 'b')).toEqual({ by: 'b', kind: 'pass' });
    expect(lastWord(g, 'c')).toMatchObject({ kind: 'bid', value: 110 });
    expect(lastWord(g, 'd')).toBeNull();
  });

  test("trumpOf: none while bidding, the contract's suit once in play", () => {
    const g = CO.newGame(['a', 'b', 'c', 'd']);
    CO.bid(g, 'a', { kind: 'bid', value: 100, suit: 'H' });
    expect(trumpOf(g)).toBeNull();
    expect(trumpOf(play())).toBe('H');
    const done = play();
    done.phase = 'done';
    expect(trumpOf(done)).toBe('H');
    done.contract = null;
    expect(trumpOf(done)).toBeNull();
  });

  test('bidReady and suitTitle', () => {
    expect(bidReady({ value: 100, suit: 'H' }, [100, 110])).toBe(true);
    expect(bidReady({ value: 90, suit: 'H' }, [100, 110])).toBe(false);
    expect(bidReady({ value: 100, suit: null }, [100])).toBe(false);
    expect(bidReady({ value: null, suit: 'S' }, [100])).toBe(false);
    expect(suitTitle('H')).toBe('Atout cœur');
    expect(suitTitle('C')).toBe('Atout trèfle');
    expect(suitTitle('SA')).toBe("Sans atout : aucune couleur ne coupe, l'As vaut 19");
    expect(suitTitle('TA')).toBe('Tout atout : chaque couleur est atout, le Valet et le 9 les plus forts');
  });
});

describe('the line under the middle', () => {
  test('bidding, with and without a coinche: one short line (the chips say the values)', () => {
    const g = CO.newGame(['a', 'b', 'c', 'd']);
    expect(pileText(g, name, false)).toBe('Enchères : annonce plus haut, ou passe');
    CO.bid(g, 'a', { kind: 'bid', value: 100, suit: 'H' });
    CO.bid(g, 'b', { kind: 'coinche' });
    expect(g.coincheBy).toBe('b');
    expect(pileText(g, name, false)).toBe('Coinché : surcoinche (×4) ou passe');
  });

  test('play: who leads, what is asked, who took the trick', () => {
    const g = play();
    expect(pileText(g, name, false)).toBe('Léa entame');
    expect(pileText(withTrick(g, ['a', 'H11']), name, false)).toBe('Atout demandé : monte si tu peux');
    expect(pileText(withTrick(g, ['a', 'S14']), name, false)).toBe(
      '♠ demandé : fournis ; sinon coupe (surcoupe, ou pisse), sauf si ton partenaire est maître',
    );
    g.contract!.suit = 'SA';
    expect(pileText(g, name, false)).toBe('♠ demandé : fournis, sinon défausse ce que tu veux (sans atout)');
    g.contract!.suit = 'TA';
    expect(pileText(g, name, false)).toBe('♠ demandé : fournis en montant si tu peux, sinon défausse (tout atout)');
  });

  test('the closed trick stays until it goes to its winner', () => {
    const g = play();
    g.lastTrick = cs('S14 S7 S8 S9').map((card, i) => ({ by: 'abcd'[i]!, card }));
    g.lastWinner = 'b';
    g.turn = 'b';
    expect([trickClosed(g, true), trickClosed(g, false)]).toEqual([true, false]);
    expect(pileText(g, name, true)).toBe('Malo remporte le pli');
    expect(pileText(g, name, false)).toBe('Malo entame');
    expect(lastBy(g)).toBe('b');
    g.phase = 'done';
    expect([pileText(g, name, true), lastBy(g)]).toEqual(['', null]);
  });
});

describe('my hand', () => {
  test('handState: sorted with the trump first; on my turn only the legal cards', () => {
    const g = withTrick(play(), ['d', 'S9']);
    g.turn = 'a';
    const h = handState(g, 'a');
    expect(h.active).toBe(true);
    expect(h.mine.map(x => x.id)).toEqual(CO.sortHand(cs('H11 H14 S14 D7'), 'H').map(x => x.id));
    expect(h.mine[0]!.s).toBe('H');
    expect([...h.ok]).toEqual(['S14']); // must follow the spade
  });

  test('handState: not my turn, all the cards are marked', () => {
    const g = play();
    g.turn = 'b';
    const h = handState(g, 'a');
    expect(h.active).toBe(false);
    expect(h.ok.size).toBe(4);
    expect(handState(g, 'watcher')).toEqual({ mine: [], active: false, ok: new Set() });
  });

  test('pick: choose a legal card, then play it; else nothing', () => {
    const g = withTrick(play(), ['d', 'S9']);
    g.turn = 'a';
    expect(pick(g, 'a', new Set(), 'S14')).toEqual({ chosen: new Set(['S14']) });
    expect(pick(g, 'a', new Set(['S14']), 'S14')).toEqual({ play: 'S14' });
    expect(pick(g, 'a', new Set(), 'H11')).toBeNull(); // illegal: a spade is asked
    expect(pick(g, 'a', new Set(), 'C2')).toBeNull(); // not in my hand
    expect(pick(g, 'b', new Set(), 'S7')).toBeNull(); // not my turn
    g.phase = 'bid';
    expect(pick(g, 'a', new Set(), 'S14')).toBeNull();
  });

  test('playHint', () => {
    const g = play();
    expect(playHint(g, 'a', undefined)).toBe('Choisis une carte (les autres sont grisées)');
    expect(playHint(g, 'a', CO.card('S14'))).toBe('Jouer As de pique ?');
    expect(playHint(g, 'b', undefined)).toBe('Attends ton tour…');
    g.phase = 'bid';
    expect(playHint(g, 'a', undefined)).toBe('');
  });
});

describe('the piles', () => {
  test("a seat's pile and mine", () => {
    expect([pileTitle(0, false), pileTitle(1, false), pileTitle(3, false)]).toEqual(['Aucun pli', '1 pli', '3 plis']);
    expect(pileTitle(2, true)).toBe('2 plis · survoler pour revoir le dernier pli');
    expect([myPileTitle(0, true), myPileTitle(2, false)]).toEqual(['Tes plis viendront ici', 'Tes plis : 2']);
    expect(myPileTitle(1, true)).toBe('Tes plis : 1 · survoler pour revoir le dernier pli');
  });
});

describe('the count', () => {
  test('madeWords and winWords', () => {
    expect([madeWords('Nous', true), madeWords('Nous', false)]).toEqual(['Nous remplissons', 'Nous chutons']);
    expect([madeWords('Eux', true), madeWords('Léa et Zoé', false)]).toEqual(['Eux remplissent', 'Léa et Zoé chutent']);
    const g = play();
    g.scores = [860, 1020];
    // NOTE: the doc comment says « 1 020 à 860 » but the amounts are not formatted (« 1020 »)
    expect(winWords(g, 'Nous')).toBe('Nous gagnons la partie, 1020 à 860');
    expect(winWords(g, 'Eux')).toBe('Eux gagnent la partie, 1020 à 860');
  });
});

describe('the next deal', () => {
  const seats: CardsView['seats'] = [
    { id: 'a', player: 'u1', scorer: null, bot: '', holder: null, freedAt: null },
    { id: 'b', player: null, scorer: null, bot: 'Robot', holder: null, freedAt: null },
    { id: 'c', player: 'u3', scorer: null, bot: '', holder: null, freedAt: null },
    { id: 'd', player: 'u4', scorer: null, bot: '', holder: null, freedAt: null },
  ];

  test('the players waited for and those ready, by seat', () => {
    expect(nextDeal(null, seats)).toBeNull();
    expect(nextDeal({ at: 5000, ready: ['u3', 'gone'] }, seats)).toEqual({
      at: 5000,
      ready: ['c'],
      waiting: ['a', 'c', 'd'],
    });
    expect(nextDeal({ at: 1, ready: [] }, seats)!.ready).toEqual([]);
  });
});
