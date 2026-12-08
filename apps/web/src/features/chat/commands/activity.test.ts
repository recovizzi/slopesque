// `/activity …` read into an activity choice (openspec: chat-activity, Commandes): each activity's own variant of the
// union (openspec: update-protocol-v2, decision 9), a card game with its number of players (update-chat-commands,
// decision 8; without its number, the window on its row: update-chat-commands, third round).
import { describe, expect, test } from 'vitest';
import { cardsChoice } from '@slopesque/shared';
import { parseActivity } from './activity';

describe('parseActivity', () => {
  test('an activity without a format', () => {
    expect(parseActivity('roulette')).toEqual({ choice: { activity: 'wheel' } });
    expect(parseActivity('Chat')).toEqual({ choice: { activity: 'chat' } });
  });
  test('an activity with formats: its window without one, else the format chosen', () => {
    expect(parseActivity('cartes')).toEqual({ kind: 'cards', game: null });
    expect(parseActivity('demi-disque amphi')).toEqual({ choice: { activity: 'disk', mode: 'amphi' } });
    expect(parseActivity('cartes coinche')).toEqual({ choice: cardsChoice('coinche') });
    expect(parseActivity('poker')).toEqual({ kind: 'cards', game: 'holdem' }); // its number to choose
  });
  test('a card game with its number of players (one of its own), or its row in the window to choose one', () => {
    expect(parseActivity('tarot')).toEqual({ kind: 'cards', game: 'tarot' });
    expect(parseActivity('cartes trou du cul')).toEqual({ kind: 'cards', game: 'tdc' });
    expect(parseActivity('tarot 5')).toEqual({ choice: { activity: 'cards', cardGame: 'tarot', playerCount: 5 } });
    expect(parseActivity('cartes trou du cul 8')).toEqual({ choice: cardsChoice('tdc', 8) });
    expect(parseActivity('poker 2')).toEqual({ choice: cardsChoice('holdem', 2) });
    expect(parseActivity('tarot 6')).toBeNull();
    expect(parseActivity('holdem 9')).toBeNull();
    expect(parseActivity('coinche 4')).toBeNull(); // one number only: none to write
  });
  test('the Sondage and Low Tide are no activities any more (openspec: remove-poll-activity, add-browser-app): unknown', () => {
    expect(parseActivity('sondage')).toBeNull();
    expect(parseActivity('low tide')).toBeNull();
    expect(parseActivity('jeux web')).toBeNull();
  });
});
