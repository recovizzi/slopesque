// `/activity …` read into an activity choice (openspec: chat-activity, Commandes): each activity's own variant of the
// union (openspec: update-protocol-v2, decision 9), a card game with its number of players (update-chat-commands,
// decision 8).
import { describe, expect, test } from 'vitest';
import { cardsChoice } from '@slopesque/shared';
import { parseActivity } from './activity';

describe('parseActivity', () => {
  test('an activity without a format', () => {
    expect(parseActivity('sondage')).toEqual({ choice: { activity: 'poll' } });
    expect(parseActivity('Low Tide')).toEqual({ choice: { activity: 'lowtide' } });
  });
  test('an activity with formats: its window without one, else the format chosen', () => {
    expect(parseActivity('cartes')).toEqual({ kind: 'cards' });
    expect(parseActivity('demi-disque amphi')).toEqual({ choice: { activity: 'disk', mode: 'amphi' } });
    expect(parseActivity('cartes coinche')).toEqual({ choice: cardsChoice('coinche') });
    expect(parseActivity('poker')).toEqual({ choice: cardsChoice('holdem') });
  });
  test("a card game with its number of players (one of its own), or the table's", () => {
    expect(parseActivity('tarot')).toEqual({ choice: { activity: 'cards', cardGame: 'tarot', players: null } });
    expect(parseActivity('tarot 5')).toEqual({ choice: { activity: 'cards', cardGame: 'tarot', players: 5 } });
    expect(parseActivity('cartes trou du cul 8')).toEqual({ choice: cardsChoice('tdc', 8) });
    expect(parseActivity('poker 2')).toEqual({ choice: cardsChoice('holdem', 2) });
    expect(parseActivity('tarot 6')).toBeNull();
    expect(parseActivity('holdem 9')).toBeNull();
    expect(parseActivity('coinche 4')).toBeNull(); // one number only: none to write
  });
});
