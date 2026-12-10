// @vitest-environment happy-dom
// Segmented: a controlled choice among a few (its markup first, then its keys and clicks).
import { render, screen } from '@testing-library/react';
import { renderToStaticMarkup as html } from 'react-dom/server';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, test, vi } from 'vitest';
import { Segmented } from '..';
import { outline } from '../../testing/outline';

const KINDS = [
  { value: 'choices', label: 'Choix définis' },
  { value: 'free', label: 'Choix libre' },
  { value: 'gradient', label: 'Gradient' },
] as const;

type Kind = (typeof KINDS)[number]['value'];

test('its group, its options, its sizes', () => {
  expect(
    outline(
      <Segmented
        value="a"
        onChange={() => undefined}
        options={[
          { value: 'a', label: 'A' },
          { value: 'b', label: 'B' },
        ]}
      />,
    ),
  ).toEqual({
    tag: 'span',
    classes: ['seg-group'],
    attrs: { role: 'group' },
    children: [
      {
        tag: 'button',
        classes: ['on', 'seg'],
        attrs: { type: 'button', 'aria-pressed': 'true', tabindex: '0' },
        children: ['A'],
      },
      {
        tag: 'button',
        classes: ['seg'],
        attrs: { type: 'button', 'aria-pressed': 'false', tabindex: '-1' },
        children: ['B'],
      },
    ],
  });
  expect(
    outline(
      <Segmented
        value="b"
        size="xs"
        wrap
        onChange={() => undefined}
        options={[
          { value: 'a', label: '80', disabled: true, 'data-v': 'a' },
          { value: 'b', label: '90', 'data-v': 'b' },
        ]}
      />,
    ),
  ).toEqual({
    tag: 'span',
    classes: ['seg-group', 'wrap', 'xs'],
    attrs: { role: 'group' },
    children: [
      {
        tag: 'button',
        classes: ['seg'],
        attrs: { type: 'button', 'aria-pressed': 'false', tabindex: '-1', disabled: '', 'data-v': 'a' },
        children: ['80'],
      },
      {
        tag: 'button',
        classes: ['on', 'seg'],
        attrs: { type: 'button', 'aria-pressed': 'true', tabindex: '0', 'data-v': 'b' },
        children: ['90'],
      },
    ],
  });
  expect(
    html(<Segmented value="a" size="lg" fill onChange={() => undefined} options={[{ value: 'a', label: 'A' }]} />),
  ).toContain('<span class="seg-group lg fill" role="group">');
});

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
