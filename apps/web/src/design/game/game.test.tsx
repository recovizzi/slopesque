// @vitest-environment happy-dom
// The game pieces: the stage's layout and head (its three variants, the historic classes the e2e reads), a player's
// name and marks, the absence (its minutes, its 5 min, drawn again while away), a player's row (its figure at the end).
import { act, render, screen } from '@testing-library/react';
import { renderToStaticMarkup as html } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { PlayerName, PlayerRow, Presence, StageActions, StageHead, StageLayout, StageWord } from '..';
import { awayFor } from './Presence';

const T0 = new Date('2026-11-27T12:00:00Z').getTime();
beforeEach(() => vi.useFakeTimers({ now: T0 }));
afterEach(() => {
  vi.useRealTimers();
});

describe('StageLayout and StageHead', () => {
  test('the layout: head, area (its attributes), actions only when given (the Toasts stand above them)', () => {
    expect(html(<StageLayout head={<i />} areaProps={{ className: 'x', 'data-a': '1' } as object} />)).toBe(
      '<div class="stage-layout"><i></i><div class="stage-area x" data-a="1"></div></div>',
    );
    expect(
      html(
        <StageLayout head={null} actions="go" data-s="">
          area
        </StageLayout>,
      ),
    ).toBe(
      '<div class="stage-layout" data-s=""><div class="stage-area">area</div>' +
        '<div class="stage-actions" data-toast-floor="">go</div></div>',
    );
  });
  test('full: the title in .topic, the sub-line in .sub, the timer unwrapped, the tools in a row', () => {
    expect(html(<StageHead title="Q ?" sub="Tour 2" timer={<b />} tools={<u />} />)).toBe(
      '<header class="stage-head"><div class="stage-head-text"><h1 class="topic">Q ?</h1><p class="sub">Tour 2</p></div>' +
        '<b></b><div class="stage-head-tools"><u></u></div></header>',
    );
    expect(html(<StageHead title="Roulette" />)).toBe(
      '<header class="stage-head"><div class="stage-head-text"><h1 class="topic">Roulette</h1></div></header>',
    );
  });
  test('compact: one line, the timer and the tools after the spacer', () => {
    expect(html(<StageHead variant="compact" title="Tarot" sub="Donne 1" timer="01:05" className="cg-head" />)).toBe(
      '<header class="stage-head compact cg-head"><b class="stage-head-title">Tarot</b>' +
        '<span class="stage-head-sub">Donne 1</span><span class="stage-head-spacer"></span>' +
        '<span class="stage-head-timer">01:05</span></header>',
    );
    expect(
      html(
        <StageHead variant="compact" title="Tarot" tools={<u />}>
          <em />
        </StageHead>,
      ),
    ).toBe(
      '<header class="stage-head compact"><b class="stage-head-title">Tarot</b><em></em><span class="stage-head-spacer"></span>' +
        '<div class="stage-head-tools"><u></u></div></header>',
    );
  });
});

describe('StageActions and StageWord', () => {
  test('a centred column under the area, its word big; the Stack props pass', () => {
    expect(
      html(
        <StageActions as="form" className="mine">
          <StageWord data-winner="">Chaud</StageWord>
        </StageActions>,
      ),
    ).toBe(
      '<form class="stack stage-controls mine" style="align-items:center;--stack-gap:var(--space-4)"><div class="stage-word" data-winner="">Chaud</div></form>',
    );
  });
});

describe('PlayerName', () => {
  test('the name alone, then its marks in order', () => {
    expect(html(<PlayerName name="Léa" />)).toBe(
      '<span class="player-name"><span class="player-name-text">Léa</span></span>',
    );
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
    const m = html(<PlayerName name="Léa" host crown={false} />);
    expect(m).toBe('<span class="player-name"><span class="player-name-text">Léa</span></span>');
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

describe('Presence', () => {
  test('here, or no start: nothing', () => {
    expect(html(<Presence state="here" since={T0} />)).toBe('');
    expect(html(<Presence state="away" since={null} />)).toBe('');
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

describe('PlayerRow', () => {
  test('a ListRow: the avatar, the name with its marks, the help and the aside', () => {
    const m = html(<PlayerRow name="Léa" hue={222} me help="hôte" aside="12" className="person" />);
    expect(m).toMatch(/^<li class="list-row player-row is-me person">/);
    expect(m).toContain('<span class="list-row-media"><span class="avatar sm"');
    expect(m).toContain(
      '<b><span class="player-name"><span class="player-name-text">Léa</span> <i>(toi)</i></span></b><small>hôte</small>',
    );
    expect(m).toContain('<span class="list-row-aside">12</span>');
  });
  test('a ranking: the rank, then a dot; a robot: its avatar', () => {
    const m = html(<PlayerRow name="Tom" hue={12} mark="dot" rank={2} />);
    expect(m).toContain('<span class="list-row-media"><span class="player-row-rank">2</span><span class="dot"');
    expect(html(<PlayerRow name="Bob" hue={0} bot />)).toContain('class="avatar sm robot"');
  });
  test('a figure: the last thing at the end, after the aside; alone without an aside; a player gone', () => {
    const m = html(<PlayerRow name="Tom" hue={12} mark="dot" rank="–" departed aside="x" figure="58 %" />);
    expect(m).toContain('<span class="list-row-aside">x<span class="player-row-figure">58 %</span></span>');
    expect(m).toContain('<span class="player-name-text">Tom</span> <i>(parti)</i>');
    expect(m).toContain('<span class="player-row-rank">–</span>');
    expect(html(<PlayerRow name="Léa" hue={1} figure={7} />)).toContain(
      '<span class="list-row-aside"><span class="player-row-figure">7</span></span>',
    );
    expect(html(<PlayerRow name="Léa" hue={1} aside="12" />)).not.toContain('player-row-figure');
  });
  test('tint: my row tinted without « (toi) »; neither me nor tint: no tint', () => {
    const m = html(<PlayerRow name="Léa" hue={222} mark="dot" rank={1} tint className="rank-row" />);
    expect(m).toMatch(/^<li class="list-row player-row is-me rank-row">/);
    expect(m).not.toContain('(toi)');
    expect(html(<PlayerRow name="Tom" hue={12} tint={false} />)).toMatch(/^<li class="list-row player-row">/);
  });
  test('a row to choose: a button, pressed when selected', () => {
    const pick = vi.fn();
    render(<PlayerRow name="Zoé" hue={140} selected onClick={pick} />);
    const b = screen.getByRole('button');
    expect(b.getAttribute('aria-pressed')).toBe('true');
    b.click();
    expect(pick).toHaveBeenCalledOnce();
  });
});
