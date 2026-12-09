import { ACTIVITY_NAMES, CARD_GAMES } from '@slopesque/shared';
import { describe, expect, test } from 'vitest';
import { ACTIVITIES } from '../../app/activities';
import { howText, kindOff, kindsOf, type Format } from './kinds';

const KINDS = kindsOf();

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
    const kind = { id: 'chat', name: '', help: '', art: null } as const;
    expect(kindOff({ ...kind, choice: chat, soon: true })).toBe(true);
    expect(kindOff({ ...kind, formats: [f(true), f(true)] })).toBe(true);
    expect(kindOff({ ...kind, formats: [f(true), f(false)] })).toBe(false);
  });
  test('an activity declared « soon »: its kind off, its formats announced with it', () => {
    const [wheel, disk, cards] = kindsOf([
      { ...ACTIVITIES.wheel, soon: true },
      { ...ACTIVITIES.disk, soon: true },
      ACTIVITIES.cards,
    ]);
    expect([wheel, disk, cards].map(k => k && kindOff(k))).toEqual([true, true, false]);
    expect(disk?.formats?.every(f => f.soon)).toBe(true);
    expect(cards?.formats?.some(f => f.soon)).toBe(false);
  });
  test('the kinds in the registry’s order, each with its picture and its line', () => {
    expect(KINDS.map(k => k.id)).toEqual(['disk', 'wheel', 'chat', 'cards']);
    for (const k of KINDS) expect([!!k.art, !!k.help]).toEqual([true, true]);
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
});
