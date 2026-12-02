import { ACTIVITY_NAMES, CARD_GAMES, READY_ACTIVITIES } from '@slopesque/shared';
import { describe, expect, test } from 'vitest';
import { activityAlone, howText, kindOf, kindOff, KINDS, ready } from './kinds';

describe('activity kinds', () => {
  test('Low Tide belongs to the web kind, any other activity to its own', () => {
    expect(kindOf('lowtide')).toBe('web');
    expect(kindOf('cards')).toBe('cards');
    expect(kindOf('disk')).toBe('disk');
  });
  test('ready: the activities the V1 plays', () => {
    for (const a of READY_ACTIVITIES) expect(ready({ activity: a } as never)).toBe(true);
    expect(ready({ activity: 'nope' } as never)).toBe(false);
  });
  test('every kind has a choice or formats, and none is off now', () => {
    for (const k of KINDS) {
      expect(Boolean(k.choice) !== Boolean(k.formats?.length)).toBe(true);
      expect(kindOff(k)).toBe(false);
    }
  });
  test('a kind with no playable choice is off', () => {
    const nope = { activity: 'nope' } as never;
    expect(kindOff({ id: 'chat', name: '', help: '', choice: nope })).toBe(true);
    expect(kindOff({ id: 'chat', name: '', help: '', formats: [{ label: '', help: '', choice: nope }] })).toBe(true);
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
