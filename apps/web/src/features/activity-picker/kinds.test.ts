import { ACTIVITY_NAMES, CARD_GAMES } from '@slopesque/shared';
import { describe, expect, test } from 'vitest';
import { activityAlone, howText, KINDS } from './kinds';

describe('activity kinds', () => {
  test('every kind has a choice or formats', () => {
    for (const k of KINDS) expect(Boolean(k.choice) !== Boolean(k.formats?.length)).toBe(true);
  });
  test('the names come from the protocol catalogue; one format per card game', () => {
    const cards = KINDS.find(k => k.id === 'cards')!;
    expect(cards.formats).toHaveLength(CARD_GAMES.length);
    expect(KINDS.find(k => k.id === 'wheel')?.name).toBe(ACTIVITY_NAMES.wheel);
  });
  test('howText: the host, a vote running, or a vote proposed', () => {
    expect(howText(true, false)).toMatch(/hôte/);
    expect(howText(false, true)).toMatch(/déjà en cours/);
    expect(howText(false, false)).toMatch(/proposé au vote/);
    expect(howText(true, true)).toBe(howText(true, false));
  });
  test("an activity alone: the table's format — the cards resume the table's game, the Demi-disque its mode", () => {
    expect(activityAlone('cards', 'holdem')).toEqual({ activity: 'cards', cardGame: 'holdem', players: null });
    expect(activityAlone('cards', 'tdc')).toEqual({ activity: 'cards', cardGame: 'tdc', players: null }); // never played
    expect(activityAlone('cards', 'tarot')).toEqual({ activity: 'cards', cardGame: 'tarot', players: null });
    expect(activityAlone('disk', 'holdem')).toEqual({ activity: 'disk', mode: null });
    expect(activityAlone('wheel', 'holdem')).toEqual({ activity: 'wheel' });
  });
});
