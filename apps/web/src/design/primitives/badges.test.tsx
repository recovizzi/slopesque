// @vitest-environment happy-dom
// Counter (nothing at 0, « 9+ », its label), IconButton and Tabs with a counter, Avatar's sizes and robot.
import { cleanup, render, screen } from '@testing-library/react';
import { renderToStaticMarkup as html } from 'react-dom/server';
import { afterEach, describe, expect, test } from 'vitest';
import { Avatar, Badge, Counter, Crown, cssVars, IconButton, Stack, Tabs } from '..';

afterEach(cleanup);

describe('Counter', () => {
  test('0 renders nothing', () => {
    const { container } = render(<Counter count={0} label="0 message" />);
    expect(container.childElementCount).toBe(0);
  });
  test('12 renders « 9+ », with its label', () => {
    render(<Counter count={12} label="12 nouveaux messages" />);
    const pill = screen.getByLabelText('12 nouveaux messages');
    expect(pill.textContent).toBe('9+');
    expect(pill.classList.contains('danger')).toBe(true);
  });
  test('9 stays 9, and the tone accent is blue', () => {
    render(<Counter count={9} tone="accent" label="9 demandes" />);
    const pill = screen.getByLabelText('9 demandes');
    expect(pill.textContent).toBe('9');
    expect(pill.classList.contains('accent')).toBe(true);
  });
  test('IconButton says the count after its label', () => {
    render(<IconButton icon="chat" label="Chat" count={2} countLabel="2 nouveaux messages" />);
    expect(screen.getByRole('button', { name: 'Chat, 2 nouveaux messages' })).toBeTruthy();
  });
  test('IconButton at 0 is the plain button', () => {
    const { container } = render(<IconButton icon="chat" label="Chat" count={0} />);
    expect(screen.getByRole('button', { name: 'Chat' })).toBeTruthy();
    expect(container.querySelector('.counter')).toBeNull();
  });
  test('a tab shows its counter', () => {
    render(
      <Tabs
        value="a"
        onChange={() => undefined}
        tabs={[{ id: 'a', label: 'Chat', count: 3, countLabel: '3 messages' }]}
      />,
    );
    expect(screen.getByLabelText('3 messages').textContent).toBe('3');
  });
});

describe('Badge, Avatar, Crown, Stack markup', () => {
  test('Badge keeps .tag and adds its options', () => {
    expect(html(<Badge>Actuel</Badge>)).toBe('<span class="tag">Actuel</span>');
    expect(
      html(
        <Badge tone="ok" size="xs" round mono>
          1
        </Badge>,
      ),
    ).toBe('<span class="tag ok xs round mono">1</span>');
    expect(
      html(
        <Badge tone="neutral" icon="clock">
          Durée 5 min
        </Badge>,
      ),
    ).toMatch(/^<span class="tag neutral has-icon"><svg [^>]*>.*<\/svg>Durée 5 min<\/span>$/);
  });
  test("Badge takes a feature's colours, geometry and outline through its custom properties", () => {
    const style = cssVars({ 'badge-bg': 'gold', 'badge-pad': '0 6px', 'badge-weight': 800, 'badge-ring': 'none' });
    expect(
      html(
        <Badge tone="custom" style={style}>
          Relance
        </Badge>,
      ),
    ).toBe(
      '<span class="tag custom" style="--badge-bg:gold;--badge-pad:0 6px;--badge-weight:800;--badge-ring:none">Relance</span>',
    );
  });
  test('Avatar: md has no size class, className passes, robot has its icon', () => {
    expect(html(<Avatar name="Tom" hue={1} size="md" className="x" />)).toContain('class="avatar x"');
    const robot = html(<Avatar name="R" hue={1} robot size="xs" />);
    expect(robot).toContain('avatar xs robot');
    expect(robot).toContain('<svg');
    // a colour instead of the hue's (a card table's seat no player is behind): its initial kept
    expect(html(<Avatar name="Biscotte" hue={1} color="var(--cg-robot)" size="xs" />)).toBe(
      '<span class="avatar xs" style="--c:var(--cg-robot)">B</span>',
    );
  });
  test('Crown is an image with a label; Stack sets its gap', () => {
    expect(html(<Crown />)).toContain('aria-label="Hôte"');
    expect(html(<Crown label="Numéro 1" className="x" />)).toMatch(
      /^<span class="crown x" role="img" aria-label="Numéro 1" title="Numéro 1"><svg/,
    );
    expect(html(<Crown size="sm" />)).toContain('class="crown sm"');
    expect(html(<Stack dir="row" gap={3} />)).toContain('stack row');
  });
});
