// @vitest-environment happy-dom
// Tabs: a controlled choice of a tab (its markup first, then its keys and clicks).
import { render, screen } from '@testing-library/react';
import { renderToStaticMarkup as html } from 'react-dom/server';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, test, vi } from 'vitest';
import { IconButton, Tabs } from '..';
import { outline } from '../../testing/outline';

test('its tablist and tabs; what follows the tabs is outside the tablist', () => {
  expect(
    html(<Tabs variant="pills" value="a" onChange={() => undefined} tabs={[{ id: 'a', label: 'Tendances' }]} />),
  ).toMatch(/^<div class="tabs pills"><div class="tab-list" role="tablist">/);
  expect(
    outline(
      <Tabs
        value="b"
        onChange={() => undefined}
        tabs={[
          { id: 'a', label: 'Profil' },
          { id: 'b', label: 'Partie' },
        ]}
      />,
    ),
  ).toEqual({
    tag: 'div',
    classes: ['tabs'],
    children: [
      {
        tag: 'div',
        classes: ['tab-list'],
        attrs: { role: 'tablist' },
        children: [
          {
            tag: 'button',
            classes: ['tab'],
            attrs: { type: 'button', role: 'tab', 'aria-selected': 'false', tabindex: '-1' },
            children: ['Profil'],
          },
          {
            tag: 'button',
            classes: ['on', 'tab'],
            attrs: { type: 'button', role: 'tab', 'aria-selected': 'true', tabindex: '0' },
            children: ['Partie'],
          },
        ],
      },
    ],
  });
  // what follows the tabs (a close button) is outside the tablist, which holds only tabs
  expect(
    html(
      <Tabs value="a" onChange={() => undefined} tabs={[{ id: 'a', label: 'Profil' }]}>
        <IconButton icon="close" label="Fermer" />
      </Tabs>,
    ),
  ).toMatch(
    /^<div class="tabs"><div class="tab-list" role="tablist"><button[^>]*role="tab"[^>]*>Profil<\/button><\/div><button class="icon-btn" type="button" title="Fermer" aria-label="Fermer">/,
  );
});

describe('Tabs', () => {
  const TABS = [
    { id: 'chat', label: 'Chat', icon: 'chat' },
    { id: 'ranking', label: 'Classement', icon: 'trophy' },
  ] as const;
  function Left({ onChange }: { onChange?: (id: string) => void }) {
    const [tab, setTab] = useState<'chat' | 'ranking'>('chat');
    return (
      <Tabs
        value={tab}
        onChange={id => {
          onChange?.(id);
          setTab(id);
        }}
        tabs={[...TABS]}
      >
        <button type="button">Fermer</button>
      </Tabs>
    );
  }
  test('a click chooses a tab: it alone is selected', async () => {
    const onChange = vi.fn();
    render(<Left onChange={onChange} />);
    await userEvent.click(screen.getByRole('tab', { name: 'Classement' }));
    expect(onChange).toHaveBeenCalledWith('ranking');
    expect(screen.getByRole('tab', { selected: true }).textContent).toBe('Classement');
    expect(screen.getByRole('tab', { name: 'Chat' }).classList.contains('on')).toBe(false);
  });
  test('Left and Right choose the next tab, round the ends; Up and Down do nothing', async () => {
    const onChange = vi.fn();
    render(<Left onChange={onChange} />);
    await userEvent.tab();
    expect(document.activeElement).toBe(screen.getByRole('tab', { name: 'Chat' }));
    await userEvent.keyboard('{ArrowDown}');
    expect(onChange).not.toHaveBeenCalled();
    await userEvent.keyboard('{ArrowLeft}');
    expect(onChange).toHaveBeenLastCalledWith('ranking');
    expect(screen.getByRole('tab', { selected: true }).textContent).toBe('Classement');
    expect(document.activeElement).toBe(screen.getByRole('tab', { name: 'Classement' }));
    await userEvent.keyboard('{ArrowRight}');
    expect(onChange).toHaveBeenLastCalledWith('chat');
    expect(screen.getAllByRole('tab').map(t => t.tabIndex)).toEqual([0, -1]);
  });
  test('what follows the tabs is outside the tablist', () => {
    render(<Left />);
    expect(screen.getByRole('tablist').contains(screen.getByRole('button', { name: 'Fermer' }))).toBe(false);
    expect(screen.getAllByRole('tab')).toHaveLength(2);
  });
  test('a counted tab is read by its name then its count, even an icon tab not chosen (its label hidden)', () => {
    render(
      <Tabs
        variant="icons"
        value="ranking"
        onChange={() => {}}
        tabs={[
          { id: 'chat', label: 'Chat', icon: 'chat', count: 2, countLabel: '2 nouveaux messages' },
          { id: 'ranking', label: 'Joueurs', icon: 'users', count: 0, countLabel: '0 message' },
        ]}
      />,
    );
    const chat = screen.getByRole('tab', { name: 'Chat, 2 nouveaux messages' });
    expect(chat.querySelector('.counter')?.textContent).toBe('2');
    expect(chat.classList.contains('has-count')).toBe(true);
    expect(screen.getByRole('tab', { name: 'Joueurs' }).querySelector('.counter')).toBeNull(); // nothing at 0
  });
});
