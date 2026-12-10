// @vitest-environment happy-dom
// PlayerName: a player's name, then its marks in order (« (toi) », the absence, the crown, « (spectateur) »,
// « (parti) », the robot).
import { render } from '@testing-library/react';
import { renderToStaticMarkup as html } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { PlayerName } from '..';
import { outline } from '../../testing/outline';

const T0 = new Date('2026-11-27T12:00:00Z').getTime();
beforeEach(() => vi.useFakeTimers({ now: T0 }));
afterEach(() => {
  vi.useRealTimers();
});

describe('PlayerName', () => {
  test('the name alone, then its marks in order', () => {
    expect(outline(<PlayerName name="Léa" />)).toEqual({
      tag: 'span',
      classes: ['player-name'],
      children: [{ tag: 'span', classes: ['player-name-text'], children: ['Léa'] }],
    });
    const all = html(<PlayerName name="Tom" me host spectator bot />);
    expect(all).toMatch(
      /^<span class="player-name"><span class="player-name-text">Tom<\/span> <i>\(toi\)<\/i> <span class="crown"[^>]*aria-label="Hôte"/,
    );
    expect(all).toContain(' <i>(spectateur)</i> <span class="player-name-bot" role="img" aria-label="Robot"');
  });
  test('departed: « (parti) » after the spectator, before the robot', () => {
    const m = html(<PlayerName name="Tom" spectator departed bot />);
    expect(m).toContain(' <i>(spectateur)</i> <i>(parti)</i> <span class="player-name-bot"');
    expect(html(<PlayerName name="Léa" />)).not.toContain('(parti)');
  });
  test("crown false: the host without the crown (its role is said elsewhere), the absence still the host's", () => {
    expect(outline(<PlayerName name="Léa" host crown={false} />)).toEqual({
      tag: 'span',
      classes: ['player-name'],
      children: [{ tag: 'span', classes: ['player-name-text'], children: ['Léa'] }],
    });
  });
  test('away: the moon after « (toi) », the host hint in its tooltip from 5 min', () => {
    render(<PlayerName name="Léa" me host presence={{ state: 'away', since: T0 - 6 * 60_000 }} />);
    const moon = document.querySelector('.player-name .presence')!;
    expect(moon.className).toBe('presence gone');
    expect(moon.getAttribute('data-tip')).toBe("Absence : 6 min · /hote donne le rôle d'hôte");
    // the library's tooltip (HoverTip): it takes the focus, its text the image's label for screen readers
    expect(moon.getAttribute('title')).toBeNull();
    expect([moon.getAttribute('role'), moon.getAttribute('aria-label'), moon.getAttribute('tabindex')]).toEqual([
      'img',
      "Absence : 6 min · /hote donne le rôle d'hôte",
      '0',
    ]);
    expect(moon.previousElementSibling?.textContent).toBe('(toi)');
  });
});
