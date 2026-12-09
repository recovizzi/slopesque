// The card games' registry: an entry for each game of the protocol, and what the common table reads of it.
import { describe, expect, test } from 'vitest';
import { CARD_GAMES, type CardsView } from '@slopesque/shared';

const CARD_GAME_KEYS = CARD_GAMES.map(g => g.key);
import { CARD_UI, cardGame } from './games';
import { preDealTitle } from './PreDeal';

describe('the card games’ registry', () => {
  test('one entry per game of the protocol, under its key', () => {
    expect(Object.keys(CARD_UI)).toEqual(CARD_GAME_KEYS);
    for (const k of CARD_GAME_KEYS) expect(cardGame(k).key).toBe(k);
  });
  test('the /activity command: a code and names of its own for each game', () => {
    const codes = CARD_GAME_KEYS.map(k => cardGame(k).command.code),
      names = CARD_GAME_KEYS.flatMap(k => cardGame(k).command.names);
    expect(new Set(codes).size).toBe(codes.length);
    expect(new Set(names).size).toBe(names.length);
    const ranks = CARD_GAME_KEYS.map(k => cardGame(k).command.rank);
    expect(new Set(ranks).size).toBe(ranks.length);
  });
  test('the wait for a seat: none in a game of elimination', () => {
    expect(CARD_GAME_KEYS.filter(k => cardGame(k).noWaiting)).toEqual(['holdem']);
  });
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
