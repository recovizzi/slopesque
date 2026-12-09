// The activities' registry: an entry for each activity of the protocol, and what the shell reads of it — its choice
// alone, its place in the « Activité » list (an announced one marked and greyed), its icon.
import { describe, expect, test } from 'vitest';
import { ACTIVITY_NAMES, type CardGameKey } from '@slopesque/shared';
import { ACTIVITIES, ACTIVITY_LIST, activityIconOf } from './activities';
import { activityOptions } from './settings/GameTab';
import { roomState } from '../testing/room';

const table = (game: CardGameKey) => {
  const room = roomState();
  return { ...room, cards: { ...room.cards, game } };
};

describe('the activities’ registry', () => {
  test('one entry per activity of the protocol, under its key; none announced today', () => {
    expect(Object.keys(ACTIVITIES).sort()).toEqual(Object.keys(ACTIVITY_NAMES).sort());
    for (const a of ACTIVITY_LIST) expect([a.key in ACTIVITIES, !!a.soon]).toEqual([true, false]);
  });
  test('the chat alone has no stage: the shell shows it as the page', () => {
    expect(ACTIVITY_LIST.filter(a => !a.Stage).map(a => a.key)).toEqual(['chat']);
  });
  test("an activity alone: the table's format — the cards resume the table's game, the Demi-disque its mode", () => {
    expect(ACTIVITIES.cards.alone(table('holdem'))).toEqual({
      activity: 'cards',
      cardGame: 'holdem',
      playerCount: null,
    });
    expect(ACTIVITIES.cards.alone(table('tdc'))).toEqual({ activity: 'cards', cardGame: 'tdc', playerCount: null }); // never played
    expect(ACTIVITIES.cards.alone(table('tarot'))).toEqual({ activity: 'cards', cardGame: 'tarot', playerCount: null });
    expect(ACTIVITIES.disk.alone(table('holdem'))).toEqual({ activity: 'disk', mode: null });
    expect(ACTIVITIES.wheel.alone(table('holdem'))).toEqual({ activity: 'wheel' });
  });
  test('an icon by key; not an activity: play', () => {
    expect([activityIconOf('cards'), activityIconOf('disk'), activityIconOf('youtube')]).toEqual([
      'cards',
      'halfDisk',
      'play',
    ]);
  });
});

describe('« Activité » in Partie', () => {
  test('every activity in the protocol’s order, each choosable', () => {
    expect(activityOptions()).toEqual([
      { value: 'chat', label: 'Chat', disabled: false },
      { value: 'disk', label: 'Demi-disque', disabled: false },
      { value: 'wheel', label: 'Roulette', disabled: false },
      { value: 'cards', label: 'Cartes', disabled: false },
    ]);
  });
  test('an activity declared « soon »: in the list, marked « (bientôt) », not choosable', () => {
    const list = ACTIVITY_LIST.map(a => (a.key === 'wheel' ? { ...a, soon: true } : a));
    expect(activityOptions(list).find(o => o.value === 'wheel')).toEqual({
      value: 'wheel',
      label: 'Roulette (bientôt)',
      disabled: true,
    });
  });
});
