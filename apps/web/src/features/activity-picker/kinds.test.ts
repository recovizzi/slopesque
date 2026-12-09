import { ACTIVITY_NAMES, CARD_GAMES } from '@slopesque/shared';
import { describe, expect, test } from 'vitest';
import { activityAlone, howText, kindOff, KINDS, type Format } from './kinds';

describe('activity kinds', () => {
  test('every activity of the protocol has its kind', () => {
    expect(KINDS.map(k => k.id).sort()).toEqual(Object.keys(ACTIVITY_NAMES).sort());
  });
  test('every kind has a choice or formats, and none is off now', () => {
    for (const k of KINDS) {
      expect(Boolean(k.choice) !== Boolean(k.formats?.length)).toBe(true);
      expect(kindOff(k)).toBe(false);
    }
  });
  test('a kind announced, or whose formats all are, is off', () => {
    const chat = { activity: 'chat' } as const,
      f = (soon: boolean): Format => ({ label: '', help: '', choice: chat, soon });
    expect(kindOff({ id: 'chat', name: '', help: '', choice: chat, soon: true })).toBe(true);
    expect(kindOff({ id: 'chat', name: '', help: '', formats: [f(true), f(true)] })).toBe(true);
    expect(kindOff({ id: 'chat', name: '', help: '', formats: [f(true), f(false)] })).toBe(false);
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
    expect(activityAlone('cards', 'holdem')).toEqual({ activity: 'cards', cardGame: 'holdem', playerCount: null });
    expect(activityAlone('cards', 'tdc')).toEqual({ activity: 'cards', cardGame: 'tdc', playerCount: null }); // never played
    expect(activityAlone('cards', 'tarot')).toEqual({ activity: 'cards', cardGame: 'tarot', playerCount: null });
    expect(activityAlone('disk', 'holdem')).toEqual({ activity: 'disk', mode: null });
    expect(activityAlone('wheel', 'holdem')).toEqual({ activity: 'wheel' });
  });
});
