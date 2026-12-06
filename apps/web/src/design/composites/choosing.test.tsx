// @vitest-environment happy-dom
// Choosing among a few: Segmented and Tabs are controlled — a click or an arrow key asks for the value, the parent sets
// it, and the chosen one says so (aria-pressed, aria-selected, `.on`) and alone is in the Tab order.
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
    expect(screen.getAllByRole('button').map(b => b.tabIndex)).toEqual([-1, 0, -1]);
  });
  test('a short label read by its name: « 10 » is « 10 images par seconde »', async () => {
    const onChange = vi.fn();
    const options = ['10', '15'].map(f => ({ value: f, label: f, name: `${f} images par seconde` }));
    render(<Segmented value="10" onChange={onChange} label="Images par seconde" options={options} />);
    const fifteen = screen.getByRole('button', { name: '15 images par seconde' });
    expect(fifteen.textContent).toBe('15');
    await userEvent.click(fifteen);
    expect(onChange).toHaveBeenCalledWith('15');
  });
  test('the arrows choose the next option, skip a disabled one, go round; Home and End', async () => {
    function Values() {
      const [v, setV] = useState('90');
      const options = ['80', '90', '100', '110'].map(x => ({ value: x, label: x, disabled: x === '100' }));
      return <Segmented value={v} onChange={setV} label="Valeur" options={options} />;
    }
    render(<Values />);
    const option = (name: string) => screen.getByRole('button', { name });
    await userEvent.tab();
    expect(document.activeElement).toBe(option('90'));
    await userEvent.keyboard('{ArrowRight}');
    expect(option('110').getAttribute('aria-pressed')).toBe('true'); // 100 is disabled
    expect(document.activeElement).toBe(option('110'));
    await userEvent.keyboard('{ArrowDown}');
    expect(document.activeElement).toBe(option('80')); // round the end
    await userEvent.keyboard('{ArrowLeft}{ArrowUp}');
    expect(document.activeElement).toBe(option('90'));
    await userEvent.keyboard('{End}');
    expect(option('110').getAttribute('aria-pressed')).toBe('true');
    await userEvent.keyboard('{Home}');
    expect(option('80').getAttribute('aria-pressed')).toBe('true');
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
