// The activity choice, one variant per activity (openspec: update-protocol-v2, decision 9): each with exactly its own
// fields; a card table always plays a game.
import { describe, expect, it } from 'vitest';
import { scoreKey } from './palmares.js';
import { activityChoice, cardGameOf, cardsChoice } from './room.js';

describe('the activity choice', () => {
  it('takes each activity with its own format', () => {
    for (const c of [
      { activity: 'chat' },
      { activity: 'disk', mode: 'amphi' },
      { activity: 'disk', mode: null },
      { activity: 'cards', cardGame: 'holdem' },
      { activity: 'cards', cardGame: 'tarot', tarotPlayers: 5 },
      { activity: 'cards', cardGame: 'tarot', tarotPlayers: null },
      { activity: 'lowtide' },
    ])
      expect(activityChoice.parse(c)).toEqual(c);
  });
  it("refuses a format missing, or another game's", () => {
    for (const c of [
      { activity: 'cards' },
      { activity: 'disk' },
      { activity: 'cards', cardGame: 'tarot' },
      { activity: 'cards', cardGame: 'bridge' },
      { activity: 'quiz' },
    ])
      expect(activityChoice.safeParse(c).success).toBe(false);
  });
  it("keeps none of another activity's fields", () => {
    expect(activityChoice.parse({ activity: 'poll', cardGame: 'tarot', mode: 'ray' })).toEqual({ activity: 'poll' });
    expect(activityChoice.parse({ activity: 'cards', cardGame: 'tdc', tarotPlayers: 5 })).toEqual({
      activity: 'cards',
      cardGame: 'tdc',
    });
  });
  it('builds the cards of a game, and reads the game and the ranking of a choice', () => {
    expect(cardsChoice('tarot')).toEqual({ activity: 'cards', cardGame: 'tarot', tarotPlayers: null });
    expect(cardsChoice('coinche')).toEqual({ activity: 'cards', cardGame: 'coinche' });
    expect(cardGameOf({ activity: 'cards', cardGame: 'holdem' })).toBe('holdem');
    expect(cardGameOf({ activity: 'poll' })).toBe('tdc');
    expect(scoreKey({ activity: 'disk', mode: null })).toBe('disk');
    expect(scoreKey(cardsChoice('tarot'))).toBe('tarot');
    expect(scoreKey({ activity: 'wheel' })).toBeNull();
  });
});
