// @vitest-environment happy-dom
// RichSelect (openspec add-decks-app, « Liste déroulante riche »): the button and its name, the window in <body> with
// the listbox, the chosen option marked and focused as it opens; the arrows, Home, End, Enter, Space, Escape, Tab, a
// click; a grid's arrows; groups; read only.
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, test, vi } from 'vitest';
import { RichSelect, type RichOption } from '..';
import { richStep } from './RichSelect';

type Id = 'classic' | 'neon' | 'aqua';
const OPTIONS: RichOption<Id>[] = [
  { id: 'classic', label: 'Classique', node: <b>Classique</b> },
  { id: 'neon', label: 'Néon, de Léa', node: <b>Néon</b> },
  { id: 'aqua', label: 'Aquarelle, de Tom', node: <b>Aquarelle</b> },
];

function Demo({ onChange, disabled, columns }: { onChange: (id: Id) => void; disabled?: boolean; columns?: number }) {
  const [v, setV] = useState<Id>('classic');
  return (
    <RichSelect
      label="Atouts"
      value={v}
      options={OPTIONS}
      onChange={id => (onChange(id), setV(id))}
      face={<i>{v}</i>}
      disabled={disabled}
      columns={columns}
    />
  );
}
const button = () => screen.getByRole('button');
const list = () => screen.queryByRole('listbox', { name: 'Atouts' });
const option = (name: string) => screen.getByRole('option', { name });

describe('RichSelect', () => {
  test('the button: its face, a chevron, its name « label : chosen »; closed', () => {
    render(<Demo onChange={() => {}} />);
    expect(button().getAttribute('aria-label')).toBe('Atouts : Classique');
    expect(button().getAttribute('aria-haspopup')).toBe('listbox');
    expect(button().getAttribute('aria-expanded')).toBe('false');
    expect(button().className).toBe('rich-select');
    expect(button().querySelector('.rich-select-face > i')?.textContent).toBe('classic');
    expect(button().querySelectorAll('svg')).toHaveLength(1);
    expect(list()).toBeNull();
  });

  test('opened: in <body>, the options with their names, the chosen one marked and focused', async () => {
    render(<Demo onChange={() => {}} />);
    await userEvent.click(button());
    expect(button().getAttribute('aria-expanded')).toBe('true');
    expect(button().classList.contains('is-open')).toBe(true);
    const pop = list()!.closest('.pop')!;
    expect(pop.className).toBe('pop pop-surface rich-select-pop');
    expect(pop.parentElement).toBe(document.body);
    expect(screen.getAllByRole('option').map(o => o.getAttribute('aria-label'))).toEqual(OPTIONS.map(o => o.label));
    const on = option('Classique');
    expect(on.getAttribute('aria-selected')).toBe('true');
    expect(on.className).toBe('rich-select-option is-on');
    const node = on.firstElementChild; // the node, directly inside the option
    expect([node?.tagName, node?.textContent, node?.attributes.length]).toEqual(['B', 'Classique', 0]);
    expect(on.querySelector('.rich-select-check')).not.toBeNull();
    expect(option('Néon, de Léa').getAttribute('aria-selected')).toBe('false');
    expect(document.activeElement).toBe(on);
  });

  test('↓ then Enter: the second option chosen, the window closed, the focus back on the button', async () => {
    const onChange = vi.fn();
    render(<Demo onChange={onChange} />);
    await userEvent.click(button());
    await userEvent.keyboard('{ArrowDown}');
    expect(document.activeElement).toBe(option('Néon, de Léa'));
    await userEvent.keyboard('{Enter}');
    expect(onChange).toHaveBeenCalledWith('neon');
    expect(list()).toBeNull();
    expect(document.activeElement).toBe(button());
    expect(button().getAttribute('aria-label')).toBe('Atouts : Néon, de Léa');
  });

  test('End, Home, ↑ held at the ends; Space chooses', async () => {
    const onChange = vi.fn();
    render(<Demo onChange={onChange} />);
    button().focus();
    await userEvent.keyboard('{ArrowDown}'); // the closed button opens with ↓
    expect(list()).not.toBeNull();
    await userEvent.keyboard('{End}');
    expect(document.activeElement).toBe(option('Aquarelle, de Tom'));
    await userEvent.keyboard('{ArrowDown}');
    expect(document.activeElement).toBe(option('Aquarelle, de Tom'));
    await userEvent.keyboard('{Home}{ArrowUp}');
    expect(document.activeElement).toBe(option('Classique'));
    await userEvent.keyboard('{ArrowDown}{ArrowDown} ');
    expect(onChange).toHaveBeenCalledWith('aqua');
    expect(list()).toBeNull();
  });

  test('Escape closes, nothing chosen, the focus back on the button; Tab closes too', async () => {
    const onChange = vi.fn();
    render(<Demo onChange={onChange} />);
    await userEvent.click(button());
    await userEvent.keyboard('{ArrowDown}{Escape}');
    expect(list()).toBeNull();
    expect(document.activeElement).toBe(button());
    await userEvent.click(button());
    await userEvent.tab();
    expect(list()).toBeNull();
    expect(onChange).not.toHaveBeenCalled();
  });

  test('a click on an option chooses it and closes; a click outside, or on the button, closes', async () => {
    const onChange = vi.fn();
    render(<Demo onChange={onChange} />);
    await userEvent.click(button());
    await userEvent.click(button());
    expect(list()).toBeNull();
    await userEvent.click(button());
    await userEvent.click(document.body);
    expect(list()).toBeNull();
    await userEvent.click(button());
    await userEvent.click(option('Aquarelle, de Tom'));
    expect(onChange).toHaveBeenCalledWith('aqua');
    expect(list()).toBeNull();
  });

  test('a grid: its columns, ← → by one, ↑ ↓ by a row', async () => {
    render(<Demo onChange={() => {}} columns={2} />);
    await userEvent.click(button());
    expect(list()!.className).toBe('scroll-area-view rich-select-list grid');
    expect(list()!.getAttribute('style')).toContain('--rich-select-columns: 2');
    await userEvent.keyboard('{ArrowDown}');
    expect(document.activeElement).toBe(option('Aquarelle, de Tom'));
    await userEvent.keyboard('{ArrowLeft}');
    expect(document.activeElement).toBe(option('Néon, de Léa'));
    expect(richStep('ArrowDown', 1, 7, 3)).toBe(4);
    expect(richStep('ArrowUp', 1, 7, 3)).toBe(0);
    expect(richStep('ArrowRight', 6, 7, 3)).toBe(6);
    expect(richStep('ArrowRight', 0, 7, 1)).toBeNull(); // a column: ← → do nothing
    expect(richStep('End', 0, 7, 3)).toBe(6);
    expect(richStep('a', 0, 7, 3)).toBeNull();
  });

  test('groups: each name above its first option, out of the list’s choices; the arrows pass over it', async () => {
    const grouped: RichOption<Id>[] = OPTIONS.map((o, i) => ({ ...o, group: i ? 'Des joueurs' : 'Par défaut' }));
    render(<RichSelect label="Atouts" value="classic" options={grouped} onChange={() => {}} face="classic" />);
    await userEvent.click(button());
    const rows = [...list()!.children].map(e => `${e.className}: ${e.textContent}`);
    expect(rows).toEqual([
      'rich-select-group: Par défaut',
      'rich-select-option is-on: Classique',
      'rich-select-group: Des joueurs',
      'rich-select-option: Néon',
      'rich-select-option: Aquarelle',
    ]);
    expect(list()!.querySelector('.rich-select-group')!.getAttribute('aria-hidden')).toBe('true');
    expect(screen.getAllByRole('option')).toHaveLength(3);
    await userEvent.keyboard('{ArrowDown}');
    expect(document.activeElement).toBe(option('Néon, de Léa'));
  });

  test('read only: shows the choice, focusable, never opens, no chevron', async () => {
    render(<Demo onChange={() => {}} disabled />);
    expect(button().getAttribute('aria-disabled')).toBe('true');
    expect(button().querySelector('svg')).toBeNull();
    await userEvent.click(button());
    button().focus();
    await userEvent.keyboard('{ArrowDown}');
    expect(list()).toBeNull();
    expect(button().getAttribute('aria-expanded')).toBe('false');
  });
});
