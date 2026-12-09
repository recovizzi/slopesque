// `/activity …` read into an activity choice (openspec: chat-activity, Commandes): each activity's own variant of the
// union (openspec: update-protocol-v2, decision 9), a card game with its number of players (update-chat-commands,
// decision 8; without its number, the window on its row: update-chat-commands, third round).
import { describe, expect, test } from 'vitest';
import { cardsChoice } from '@slopesque/shared';
import { ACTIVITY_LIST } from '../../../app/activities';
import { actsOf, parseActivity } from './activity';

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

describe('an activity announced (« Bientôt »)', () => {
  const soon = (k: 'wheel' | 'disk') => actsOf(ACTIVITY_LIST.map(a => (a.key === k ? { ...a, soon: true } : a)));
  test('said, never chosen: the activity, or any of its formats', () => {
    expect(parseActivity('roulette', soon('wheel'))).toEqual({ soon: 'Roulette' });
    expect(parseActivity('demi-disque', soon('disk'))).toEqual({ soon: 'Demi-disque' });
    expect(parseActivity('demi-disque amphi', soon('disk'))).toEqual({ soon: 'Demi-disque' });
    const amphi = actsOf(
      ACTIVITY_LIST.map(a =>
        a.key === 'disk' ? { ...a, formats: a.formats?.map(f => ({ ...f, soon: f.code === 'amphitheatre' })) } : a,
      ),
    );
    expect(parseActivity('demi-disque amphi', amphi)).toEqual({ soon: 'Amphithéâtre' });
    expect(parseActivity('amphi', amphi)).toEqual({ soon: 'Amphithéâtre' });
    expect(parseActivity('demi-disque rayon', amphi)).toEqual({ choice: { activity: 'disk', mode: 'ray' } });
    expect(parseActivity('roulette', soon('disk'))).toEqual({ choice: { activity: 'wheel' } });
  });
  test('none today', () => expect(actsOf().filter(a => a.soon)).toEqual([]));
});
