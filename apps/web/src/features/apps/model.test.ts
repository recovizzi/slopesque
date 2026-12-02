import { describe, expect, test } from 'vitest';
import {
  byOpening,
  close,
  idle,
  MAX_OPEN,
  NO_APPS,
  oldest,
  opening,
  restore,
  show,
  toRoom,
  type AppsState,
} from './model';

const openAll = (ids: string[]) => ids.reduce<AppsState>((s, id, i) => show(s, id, 100 + i), NO_APPS);

describe('opening, showing, closing', () => {
  test('a new app opens at the left and is shown', () => {
    const s = openAll(['a', 'b']);
    expect(s.open.map(o => o.id)).toEqual(['b', 'a']);
    expect(s.active).toBe('b');
  });
  test('showing an open app moves it to the left, its opening time kept', () => {
    const s = show(openAll(['a', 'b', 'c']), 'a', 999);
    expect(s.open.map(o => o.id)).toEqual(['a', 'c', 'b']);
    expect(s.open[0]).toEqual({ id: 'a', at: 100, seen: 999 });
    expect(s.active).toBe('a');
  });
  test('what opening does: show, open, or ask to close the one opened first', () => {
    const s = openAll(['a', 'b', 'c', 'd', 'e']);
    expect(s.open).toHaveLength(MAX_OPEN);
    expect(opening(s, 'c')).toEqual({ kind: 'show' });
    expect(opening(openAll(['a']), 'b')).toEqual({ kind: 'open' });
    // « a » shown again (the most recent at the left) is still the oldest opened
    expect(opening(show(s, 'a', 999), 'f')).toEqual({ kind: 'full', oldest: 'a' });
  });
  test('closing the oldest then opening the 6th', () => {
    const s = show(close(openAll(['a', 'b', 'c', 'd', 'e']), 'a'), 'f', 200);
    expect(s.open.map(o => o.id)).toEqual(['f', 'e', 'd', 'c', 'b']);
  });
  test('never more than 5: past it, the oldest opened is dropped', () => {
    const s = show(openAll(['a', 'b', 'c', 'd', 'e']), 'f', 200);
    expect(s.open.map(o => o.id)).toEqual(['f', 'e', 'd', 'c', 'b']);
  });
  test('closing the app shown brings the room back; another keeps it', () => {
    const s = openAll(['a', 'b']);
    expect(close(s, 'b')).toEqual({ open: [{ id: 'a', at: 100, seen: 100 }], active: null });
    expect(close(s, 'a').active).toBe('b');
  });
  test('back to the room: the apps stay open', () => {
    const s = toRoom(openAll(['a', 'b']), 0);
    expect(s.active).toBeNull();
    expect(s.open).toHaveLength(2);
  });
  test('the oldest, and the panes in the order of opening', () => {
    const s = show(openAll(['a', 'b', 'c']), 'a', 999);
    expect(oldest(s)).toBe('a');
    expect(oldest(NO_APPS)).toBeNull();
    expect(byOpening(s.open).map(o => o.id)).toEqual(['a', 'b', 'c']);
  });
});

describe('restore (what the device kept)', () => {
  const ok = (id: string) => id !== 'gone';
  test('the open apps and the one shown', () => {
    const kept = {
      open: [
        { id: 'b', at: 2, seen: 9 },
        { id: 'a', at: 1, seen: 8 },
      ],
      active: 'a',
    };
    expect(restore(kept, ok)).toEqual(kept);
  });
  test('unknown, repeated, broken entries left out; the one shown only if still open', () => {
    const kept = {
      open: [{ id: 'gone', at: 1 }, { id: 'a', at: 2 }, { id: 'a', at: 3 }, { id: 4 }, null, 'x'],
      active: 'gone',
    };
    expect(restore(kept, ok)).toEqual({ open: [{ id: 'a', at: 2, seen: 2 }], active: null }); // no `seen` kept: the opening date
  });
  test('5 at most', () => {
    const open = ['a', 'b', 'c', 'd', 'e', 'f'].map((id, at) => ({ id, at, seen: at }));
    expect(restore({ open, active: 'f' }, ok)).toEqual({ open: open.slice(0, 5), active: null });
  });
  test('nothing kept, or not an object', () => {
    expect(restore(null, ok)).toEqual(NO_APPS);
    expect(restore('x', ok)).toEqual(NO_APPS);
    expect(restore({ open: 'x' }, ok)).toEqual(NO_APPS);
  });
});

describe('idle (an app out of the foreground for a week)', () => {
  const DAY = 24 * 60 * 60 * 1000;
  const s: AppsState = {
    open: [
      { id: 'a', at: 0, seen: 0 },
      { id: 'b', at: 0, seen: 3 * DAY },
      { id: 'c', at: 0, seen: 0 },
    ],
    active: 'c',
  };
  test('closes after exactly a week, never the one shown', () => {
    expect(idle(s, 7 * DAY - 1)).toEqual([]);
    expect(idle(s, 7 * DAY)).toEqual(['a']);
    expect(idle(s, 10 * DAY)).toEqual(['a', 'b']);
  });
  test('leaving the stage starts the week from then', () => {
    const back = toRoom(s, 9 * DAY);
    expect(idle(back, 10 * DAY)).toEqual(['a', 'b']);
    expect(back.open.find(o => o.id === 'c')?.seen).toBe(9 * DAY);
  });
  test('showing an app renews it', () => {
    expect(show(s, 'a', 6 * DAY).open[0]).toEqual({ id: 'a', at: 0, seen: 6 * DAY });
  });
});
