// @vitest-environment happy-dom
// useLongPress: a click does the first action; the pointer held 2 s does the second at once and its click is
// swallowed; released before, nothing but the click; Maj + Entrée / Maj + Espace do the second, not the click.
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { Button, useLongPress } from '.';
import { LONG_PRESS_MS } from './long-press';

function Step({ log }: { log: string[] }) {
  const press = useLongPress(
    () => log.push('suivant'),
    () => log.push('fin'),
  );
  return <Button {...press}>Suivant</Button>;
}

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe('useLongPress', () => {
  test('a click: the first action', () => {
    const log: string[] = [];
    render(<Step log={log} />);
    const b = screen.getByRole('button', { name: 'Suivant' });
    fireEvent.pointerDown(b, { button: 0 });
    act(() => void vi.advanceTimersByTime(LONG_PRESS_MS - 100));
    fireEvent.pointerUp(b);
    fireEvent.click(b);
    expect(log).toEqual(['suivant']);
  });

  test('held 2 s: the second action, at once; the click that ends it swallowed, the next one not', () => {
    const log: string[] = [];
    render(<Step log={log} />);
    const b = screen.getByRole('button', { name: 'Suivant' });
    fireEvent.pointerDown(b, { button: 0 });
    act(() => void vi.advanceTimersByTime(LONG_PRESS_MS));
    expect(log).toEqual(['fin']);
    fireEvent.pointerUp(b);
    fireEvent.click(b);
    expect(log).toEqual(['fin']);
    fireEvent.pointerDown(b, { button: 0 });
    fireEvent.pointerUp(b);
    fireEvent.click(b);
    expect(log).toEqual(['fin', 'suivant']);
  });

  test('left before 2 s, or another button: no long press', () => {
    const log: string[] = [];
    render(<Step log={log} />);
    const b = screen.getByRole('button', { name: 'Suivant' });
    fireEvent.pointerDown(b, { button: 0 });
    fireEvent.pointerLeave(b);
    fireEvent.pointerDown(b, { button: 2 });
    act(() => void vi.advanceTimersByTime(LONG_PRESS_MS * 2));
    expect(log).toEqual([]);
  });

  test('Maj + Entrée, Maj + Espace: the second action, not the click', () => {
    const log: string[] = [];
    render(<Step log={log} />);
    const b = screen.getByRole('button', { name: 'Suivant' });
    expect(fireEvent.keyDown(b, { key: 'Enter', shiftKey: true })).toBe(false);
    fireEvent.keyDown(b, { key: ' ', shiftKey: true });
    expect(fireEvent.keyUp(b, { key: ' ', shiftKey: true })).toBe(false);
    expect(fireEvent.keyDown(b, { key: 'Enter' })).toBe(true);
    expect(log).toEqual(['fin', 'fin']);
  });
});
