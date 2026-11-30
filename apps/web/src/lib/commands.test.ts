// `/activity …` read into an activity choice (openspec: chat-activity, Commandes): each activity's own variant of the
// union (openspec: update-protocol-v2, decision 9).
import { describe, expect, test } from 'vitest';
import { parseActivity } from './commands';

describe('parseActivity', () => {
  test('an activity without a format', () => {
    expect(parseActivity('sondage')).toEqual({ choice: { activity: 'poll' } });
    expect(parseActivity('Low Tide')).toEqual({ choice: { activity: 'lowtide' } });
  });
  test('an activity with formats: its window without one, else the format chosen', () => {
    expect(parseActivity('cartes')).toEqual({ kind: 'cards' });
    expect(parseActivity('demi-disque amphi')).toEqual({ choice: { activity: 'disk', mode: 'amphi' } });
    expect(parseActivity('cartes coinche')).toEqual({ choice: { activity: 'cards', cardGame: 'coinche' } });
    expect(parseActivity('poker')).toEqual({ choice: { activity: 'cards', cardGame: 'holdem' } });
  });
  test("the Tarot with its seats, or the table's", () => {
    expect(parseActivity('tarot')).toEqual({ choice: { activity: 'cards', cardGame: 'tarot', tarotPlayers: null } });
    expect(parseActivity('tarot 5')).toEqual({ choice: { activity: 'cards', cardGame: 'tarot', tarotPlayers: 5 } });
    expect(parseActivity('tarot 6')).toBeNull();
    expect(parseActivity('coinche 4')).toBeNull();
  });
});
