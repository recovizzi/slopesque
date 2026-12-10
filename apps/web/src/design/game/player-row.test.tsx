// @vitest-environment happy-dom
// PlayerRow: a player's row in a list (its mark, rank, help, aside and figure at the end, my row's tint, a row to
// choose).
import { render, screen } from '@testing-library/react';
import { renderToStaticMarkup as html } from 'react-dom/server';
import { describe, expect, test, vi } from 'vitest';
import { PlayerRow } from '..';
import { outlineHtml } from '../../testing/outline';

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
  test("a ranking's context: the whole help under the name, a plain small, nothing cut nor repeated in a tooltip", () => {
    const context = '6 / 12 tours · 50 % · 1 perfect · moy. 79,2 · hier';
    render(<PlayerRow name="Hugo" hue={184} mark="dot" rank={2} help={context} figure="50 %" />);
    const text = document.querySelector('.list-row-text')!;
    expect(outlineHtml(text.querySelector('small')!.outerHTML)).toEqual([{ tag: 'small', children: [context] }]);
    expect(text.querySelector('.list-row-text > b')?.textContent).toBe('Hugo');
    expect(document.querySelector('.list-row-body')!.getAttribute('title')).toBeNull();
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
