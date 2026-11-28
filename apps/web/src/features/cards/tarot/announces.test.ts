// The Tarot's announcements and écart in words (openspec refactor-architecture, card-games « Confirmer un chelem »,
// « Montrer une poignée », « Le Roi appelé dans ma main », « L'écart sous le tapis »): the chelem's points from the
// engine, a poignée's trumps as the engine shows them, the names a screen reader reads.
import { describe, expect, test } from 'vitest';
import { Tarot as TA } from '@slopesque/engines';
import { callLabel, CHELEM_ASK, ecartLabel, handfulTerms, signed, takeBackLabel, theCard } from './announces';

const DECK = new Map(TA.deck().map(c => [c.id, c]));
const hand = (ids: string) => ids.split(' ').map(id => DECK.get(id)!);

describe('the chelem', () => {
  test("its consequence in one line, the engine's points", () => {
    expect(signed(TA.CHELEM.announced)).toBe('+400');
    expect(CHELEM_ASK.line).toBe('Tous les plis : +400 si tu les fais, −200 sinon. Tu entames.');
  });
});

describe('a poignée', () => {
  test('the lowest trumps, its name, its bonus; its name for a reader lists them', () => {
    const h = handfulTerms(hand('S2 T2 T5 T7 T9 T11 T12 T14 T16 T18 T19 T20 T21'), 4, 1);
    expect([h.name, h.count, h.bonus]).toEqual(['Simple poignée', '10 atouts', '+20']);
    expect(h.cards.map(c => c.r)).toEqual([2, 5, 7, 9, 11, 12, 14, 16, 18, 19]);
    expect(h.label).toBe(
      'Montrer une simple poignée : 20 points pour le camp qui gagne la donne ; 10 atouts montrés : 2, 5, 7, 9, 11, 12, 14, 16, 18 et 19',
    );
  });
  test('at 5, the Excuse completes it', () => {
    const h = handfulTerms(hand('S3 T2 T4 T7 T9 T12 T15 T18 EX'), 5, 1);
    expect(h.count).toBe('8 atouts');
    expect(h.label.endsWith("2, 4, 7, 9, 12, 15, 18 et l'Excuse")).toBe(true);
  });
  test('a double: 30 points', () =>
    expect(handfulTerms(hand('T1 T2 T3 T4 T5 T6 T7 T8 T9 T10 T11 T12 T13'), 4, 2).bonus).toBe('+30'));
});

describe('a card to call, my écart', () => {
  test('its article; mine: I play alone', () => {
    expect(theCard(DECK.get('H14')!)).toBe('le Roi de cœur');
    expect(callLabel(DECK.get('S14')!, false, 5)).toBe('Appeler le Roi de pique');
    expect(callLabel(DECK.get('H14')!, true, 5)).toBe(
      'Appeler le Roi de cœur — il est dans ta main : tu joues seul contre 4',
    );
    expect(callLabel(DECK.get('D13')!, true, 5)).toBe(
      'Appeler la Dame de carreau — elle est dans ta main : tu joues seul contre 4',
    );
  });
  test('the pile and a card in it', () => {
    expect(ecartLabel(2, 6)).toBe('Ton écart : 2 cartes sur 6');
    expect(ecartLabel(1, 3)).toBe('Ton écart : 1 carte sur 3');
    expect(takeBackLabel(DECK.get('S7')!)).toBe('Reprendre le 7 de pique');
  });
});
