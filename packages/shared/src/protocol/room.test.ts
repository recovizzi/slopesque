// The activity choice, one variant per activity (openspec: update-protocol-v2, decision 9): each with exactly its own
// fields; a card table always plays a game.
import { describe, expect, it } from 'vitest';
import { scoreKey } from './palmares.js';
import {
  activityChoice,
  cardGameOf,
  cardsChoice,
  choiceLabel,
  resolveChoice,
  sameChoice,
  type ActivityChoice,
} from './room.js';

describe('the activity choice', () => {
  it('takes each activity with its own format', () => {
    for (const c of [
      { activity: 'chat' },
      { activity: 'disk', mode: 'amphi' },
      { activity: 'disk', mode: null },
      { activity: 'cards', cardGame: 'holdem', playerCount: 2 },
      { activity: 'cards', cardGame: 'tdc', playerCount: null },
      { activity: 'cards', cardGame: 'coinche', playerCount: 4 },
      { activity: 'cards', cardGame: 'tarot', playerCount: 5 },
      { activity: 'cards', cardGame: 'tarot', playerCount: null },
      { activity: 'wheel' },
    ])
      expect(activityChoice.parse(c)).toEqual(c);
  });
  it("refuses a format missing, or another game's", () => {
    for (const c of [
      { activity: 'cards' },
      { activity: 'disk' },
      { activity: 'lowtide' }, // no web games any more (add-browser-app)
      { activity: 'cards', cardGame: 'tarot' },
      { activity: 'cards', cardGame: 'holdem' },
      { activity: 'cards', cardGame: 'tarot', tarotPlayers: 5 },
      { activity: 'cards', cardGame: 'tarot', playerCount: 3 },
      { activity: 'cards', cardGame: 'coinche', playerCount: 5 },
      { activity: 'cards', cardGame: 'holdem', playerCount: 9 },
      { activity: 'cards', cardGame: 'bridge', playerCount: null },
      { activity: 'quiz' },
      { activity: 'poll' }, // the Sondage is no activity any more (openspec: remove-poll-activity)
    ])
      expect(activityChoice.safeParse(c).success).toBe(false);
  });
  it("keeps none of another activity's fields", () => {
    expect(activityChoice.parse({ activity: 'wheel', cardGame: 'tarot', mode: 'ray' })).toEqual({ activity: 'wheel' });
    expect(activityChoice.parse({ activity: 'cards', cardGame: 'tdc', playerCount: 5, mode: 'ray' })).toEqual({
      activity: 'cards',
      cardGame: 'tdc',
      playerCount: 5,
    });
  });
  it('builds the cards of a game, and reads the game and the ranking of a choice', () => {
    expect(cardsChoice('tarot')).toEqual({ activity: 'cards', cardGame: 'tarot', playerCount: null });
    expect(cardsChoice('holdem', 4)).toEqual({ activity: 'cards', cardGame: 'holdem', playerCount: 4 });
    expect(cardGameOf(cardsChoice('holdem'))).toBe('holdem');
    expect(cardGameOf({ activity: 'wheel' })).toBe('tdc');
    expect(scoreKey({ activity: 'disk', mode: null })).toBe('disk');
    expect(scoreKey(cardsChoice('tarot'))).toBe('tarot');
    expect(scoreKey({ activity: 'wheel' })).toBeNull();
  });
});

describe('the same choice, and how the chat says one', () => {
  const table = { seats: { tdc: 4, tarot: 5, holdem: 6, coinche: 4 }, diskMode: 'amphi' as const };
  const tarot5 = cardsChoice('tarot', 5);
  it('resolves a format left to the table', () => {
    expect(resolveChoice(cardsChoice('tarot'), table)).toEqual(tarot5);
    expect(resolveChoice({ activity: 'disk', mode: null }, table)).toEqual({ activity: 'disk', mode: 'amphi' });
    expect(resolveChoice({ activity: 'wheel' }, table)).toEqual({ activity: 'wheel' });
  });
  it('the same game at the same number of players, the same mode, an activity without format: the same', () => {
    const same = (now: ActivityChoice, to: ActivityChoice) => sameChoice(now, to, table);
    expect(same(cardsChoice('tarot', 4), tarot5)).toBe(true); // the table's seats say 5 (from the next deal)
    expect(same(tarot5, cardsChoice('tarot'))).toBe(true);
    expect(same(tarot5, cardsChoice('tarot', 4))).toBe(false); // the game played, other settings: a change
    expect(same(tarot5, cardsChoice('holdem', 6))).toBe(false);
    expect(same({ activity: 'wheel' }, tarot5)).toBe(false);
    expect(same({ activity: 'disk', mode: 'amphi' }, { activity: 'disk', mode: null })).toBe(true);
    expect(same({ activity: 'disk', mode: 'amphi' }, { activity: 'disk', mode: 'ray' })).toBe(false);
    expect(same({ activity: 'wheel' }, { activity: 'wheel' })).toBe(true);
    expect(same({ activity: 'chat' }, { activity: 'wheel' })).toBe(false);
  });
  it('names a game with its number of players when it has several', () => {
    expect(choiceLabel(tarot5)).toBe('Tarot à 5');
    expect(choiceLabel(cardsChoice('tdc', 6))).toBe('Trou du cul à 6');
    expect(choiceLabel(cardsChoice('tarot'))).toBe('Tarot');
    expect(choiceLabel(cardsChoice('coinche', 4))).toBe('Coinche');
    expect(choiceLabel({ activity: 'disk', mode: 'amphi' })).toBe('Demi-disque · Amphithéâtre');
    expect(choiceLabel({ activity: 'disk', mode: null })).toBe('Demi-disque');
    expect(choiceLabel({ activity: 'wheel' })).toBe('Roulette');
  });
});
