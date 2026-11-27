// @vitest-environment happy-dom
// Choosing among a few: Segmented and Tabs are controlled — a click asks for the value, the parent sets it, and the
// chosen one says so (aria-pressed, aria-selected, `.on`).
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { Segmented, Tabs } from '..';

afterEach(cleanup);

const KINDS = [
  { value: 'choices', label: 'Choix définis' },
  { value: 'free', label: 'Choix libre' },
  { value: 'gradient', label: 'Gradient' },
] as const;
type Kind = (typeof KINDS)[number]['value'];

describe('Segmented', () => {
  test('a click gives the value; the parent chooses', async () => {
    const onChange = vi.fn();
    render(<Segmented value="choices" onChange={onChange} label="Type de réponse" options={[...KINDS]} />);
    await userEvent.click(screen.getByRole('button', { name: 'Gradient' }));
    expect(onChange).toHaveBeenCalledWith('gradient');
    // controlled: nothing changes until the parent sets the value
    expect(screen.getByRole('button', { name: 'Choix définis' }).getAttribute('aria-pressed')).toBe('true');
  });
  test('the chosen one is pressed, and only it', async () => {
    function Kinds() {
      const [kind, setKind] = useState<Kind>('choices');
      return <Segmented value={kind} onChange={setKind} label="Type de réponse" options={[...KINDS]} />;
    }
    render(<Kinds />);
    expect(screen.getByRole('group', { name: 'Type de réponse' })).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Choix libre' }));
    const pressed = screen.getAllByRole('button').filter(b => b.getAttribute('aria-pressed') === 'true');
    expect(pressed.map(b => b.textContent)).toEqual(['Choix libre']);
    expect(pressed[0].classList.contains('on')).toBe(true);
  });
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
  test('what follows the tabs is outside the tablist', () => {
    render(<Left />);
    expect(screen.getByRole('tablist').contains(screen.getByRole('button', { name: 'Fermer' }))).toBe(false);
    expect(screen.getAllByRole('tab')).toHaveLength(2);
  });
});
