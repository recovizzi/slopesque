// What the activities saved in a room's rules, read again: what the current code saves reads back as it was, and a field
// that does not fit falls back to its default without taking the others with it.
import { describe, expect, it } from 'vitest';
import { Disk, Holdem } from '@slopesque/engines';
import { CARD_GAMES, CARD_PLAYERS } from '@slopesque/shared';
import { readSavedCards, readSavedGame } from '../../src/activities/cards/saved.js';
import { readSavedDisk } from '../../src/activities/disk/saved.js';
import { readSavedWheel } from '../../src/activities/wheel/saved.js';
import { readSaved } from '../../src/rooms/read-saved.js';
import { z } from 'zod';

describe('readSaved', () => {
  const shape = { n: z.number(), s: z.string() };
  it('keeps the fields that fit, drops the others, reads a non-object as empty', () => {
    expect(readSaved(shape, { n: 1, s: 'a', extra: true })).toEqual({ n: 1, s: 'a' });
    expect(readSaved(shape, { n: 'x', s: 'a' })).toEqual({ s: 'a' });
    for (const raw of [null, undefined, 3, 'a', [1, 2]]) expect(readSaved(shape, raw)).toEqual({});
  });
  it('keeps the unknown fields as saved on request, the known ones read', () => {
    expect(readSaved(shape, { n: 'x', s: 'a', later: { k: 1 } }, true)).toEqual({ s: 'a', later: { k: 1 } });
  });
});

describe('the Demi-disque’s save', () => {
  const kept = {
    rules: { ...Disk.DEFAULT_RULES, topic: 'Les films ?', roundSeconds: 60 as const, mode: 'amphi' as const },
    round: 3,
    guessing: true,
  };
  it('reads what DiskActivity.save writes back as it was', () => {
    expect(readSavedDisk(kept)).toEqual(kept);
    expect(readSavedDisk({ rules: Disk.DEFAULT_RULES, round: 1, guessing: false })).toEqual({
      rules: Disk.DEFAULT_RULES,
      round: 1,
      guessing: false,
    });
  });
  it('reads a room that saved nothing, or a part, as the defaults', () => {
    expect(readSavedDisk(undefined)).toEqual({ rules: {} });
    expect(readSavedDisk({ round: 2 })).toEqual({ rules: {}, round: 2 });
    expect(readSavedDisk({ rules: { topic: 'x' } })).toEqual({ rules: { topic: 'x' } });
  });
  it('drops only the field that does not fit', () => {
    const r = readSavedDisk({ rules: { ...kept.rules, roundSeconds: 45, mode: 'circle' }, round: 0, guessing: 'yes' });
    expect(r).toEqual({ rules: { topic: 'Les films ?', left: 'de gauche', right: 'de droite' } });
  });
});

describe('the Roulette’s save', () => {
  const kept = {
    items: [
      { label: 'Pizza', weight: '2' },
      { label: 'Sushi', weight: '' },
    ],
    needle: 1.5,
  };
  it('reads what the wheel saves back as it was, with or without its round', () => {
    expect(readSavedWheel(kept)).toEqual(kept);
    expect(readSavedWheel({ ...kept, round: 4 })).toEqual({ ...kept, round: 4 });
  });
  it('drops the items that do not fit, keeps the needle', () => {
    expect(readSavedWheel({ items: 'nope', needle: 2 })).toEqual({ needle: 2 });
    expect(readSavedWheel({ items: [{ label: 1 }], needle: 2, round: 1.5 })).toEqual({ needle: 2 });
    expect(readSavedWheel(null)).toEqual({});
  });
});

describe('the table’s save', () => {
  const settings = {
    ...Object.fromEntries(CARD_GAMES.map(g => [g.key, CARD_PLAYERS[g.key][0]])),
    bots: 'moyen',
    dealMode: 'classic',
    look: { trumps: null, back: 'a2c4e6f8-0000-4000-8000-000000000000', bots: null },
    coincheTarget: 1500,
    holdemRules: { stack: 500, every: 0 },
  };
  it('reads the settings the table saves back as they were', () => {
    expect(readSavedCards(settings)).toEqual(settings);
    expect(readSavedCards({ holdemRules: Holdem.DEFAULT_SETTINGS })).toEqual({ holdemRules: Holdem.DEFAULT_SETTINGS });
  });
  it('keeps a look saved before the robots’ names, and the keys another version added', () => {
    const old = { look: { trumps: null, back: null }, newerGame: { a: 1 } };
    expect(readSavedCards(old)).toEqual(old);
  });
  it('drops only the settings that do not fit', () => {
    const r = readSavedCards({
      ...settings,
      bots: 'expert',
      tarot: 9,
      holdemRules: { stack: 1, every: 10 },
      dealMode: 3,
    });
    expect(r).toEqual({ ...settings, bots: undefined, tarot: undefined, holdemRules: undefined, dealMode: undefined });
    expect(Object.keys(r)).not.toContain('bots');
    expect(readSavedCards('x')).toEqual({});
  });
  it('reads the game last played as a key only', () => {
    expect(readSavedGame('tarot')).toBe('tarot');
    expect(readSavedGame(4)).toBeUndefined();
  });
});
