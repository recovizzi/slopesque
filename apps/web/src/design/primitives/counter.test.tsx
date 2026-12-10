// @vitest-environment happy-dom
// Counter: nothing at 0, « 9+ », its label; IconButton and Tabs with a counter.
import { render, screen } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { Counter, IconButton, Tabs } from '..';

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
