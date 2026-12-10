// @vitest-environment happy-dom
// Presence: a player's absence, its minutes, its 5 min, drawn again while away.
import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { Presence } from '..';
import { outlineAll } from '../../testing/outline';
import { awayFor } from './Presence';

const T0 = new Date('2026-11-27T12:00:00Z').getTime();
beforeEach(() => vi.useFakeTimers({ now: T0 }));
afterEach(() => {
  vi.useRealTimers();
});

describe('Presence', () => {
  test('here, or no start: nothing', () => {
    expect(outlineAll(<Presence state="here" since={T0} />)).toEqual([]);
    expect(outlineAll(<Presence state="away" since={null} />)).toEqual([]);
  });
  test('the minutes (at least 1), gone from 5', () => {
    expect(awayFor(T0, T0 + 10_000)).toEqual({ text: '1 min', gone: false });
    expect(awayFor(T0, T0 + 4 * 60_000 + 59_000)).toEqual({ text: '4 min', gone: false });
    expect(awayFor(T0, T0 + 5 * 60_000)).toEqual({ text: '5 min', gone: true });
  });
  test('drawn again every 30 s while away; no host hint for another player', () => {
    render(<Presence state="away" since={T0 - 4 * 60_000} data-p="" />);
    const moon = () => document.querySelector('[data-p]')!;
    expect(moon().className).toBe('presence away');
    expect(moon().getAttribute('data-tip')).toBe('Absence : 4 min');
    act(() => void vi.advanceTimersByTime(60_000));
    expect(moon().className).toBe('presence gone');
    expect(moon().getAttribute('data-tip')).toBe('Absence : 5 min');
  });
  test('a long absence is rounded, never a count of minutes', () => {
    expect(awayFor(T0 - 3 * 86_400_000, T0).text).toBe('3 j');
    render(<Presence state="away" since={T0 - (5 * 3_600_000 + 20 * 60_000)} host data-p="" />);
    expect(document.querySelector('[data-p]')!.getAttribute('data-tip')).toBe(
      "Absence : 5 h · /hote donne le rôle d'hôte",
    );
  });
});
