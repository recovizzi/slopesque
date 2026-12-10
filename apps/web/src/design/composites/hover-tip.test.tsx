// @vitest-environment happy-dom
// HoverTip: the library's tooltip for what is hovered or focused.
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';
import { HoverTip, Presence, Timestamp } from '..';

test('HoverTip: the names of what is hovered, then nothing', () => {
  render(
    <>
      <HoverTip />
      <span data-names="Léa, Tom">2</span>
      <span>rien</span>
    </>,
  );
  const tip = document.querySelector<HTMLElement>('.tip')!;
  expect(tip.hidden).toBe(true);
  fireEvent.pointerOver(screen.getByText('2'));
  expect(tip.hidden).toBe(false);
  expect(tip.textContent).toBe('Léa, Tom');
  fireEvent.pointerOver(screen.getByText('rien'));
  expect(tip.hidden).toBe(true);
});

test('HoverTip: a button whose menu is open has no tip; the one shown goes when its menu opens', async () => {
  render(
    <>
      <HoverTip />
      <button type="button" data-tip="Plus d’outils" aria-expanded="true">
        ouvert
      </button>
      <button type="button" data-tip="Grille" aria-expanded="false">
        fermé
      </button>
    </>,
  );
  const tip = document.querySelector<HTMLElement>('.tip')!;
  fireEvent.pointerOver(screen.getByText('ouvert'));
  expect(tip.hidden).toBe(true);
  fireEvent.pointerOver(screen.getByText('fermé'));
  expect(tip.hidden).toBe(false);
  act(() => screen.getByText('fermé').setAttribute('aria-expanded', 'true'));
  await act(async () => {});
  expect(tip.hidden).toBe(true);
});

test('HoverTip: a [data-tip] focused with the keyboard, its text followed, Escape and the focus gone hide it', async () => {
  render(
    <>
      <HoverTip />
      <Timestamp at={new Date(2026, 10, 28, 14, 32).getTime()} />
      <Presence state="away" since={Date.now() - 2 * 60_000} />
      <button type="button">après</button>
    </>,
  );
  const tip = screen.getByRole('tooltip', { hidden: true });
  await userEvent.tab();
  expect(document.activeElement?.tagName).toBe('TIME');
  expect([tip.hidden, tip.textContent]).toEqual([false, 'samedi 28 novembre 2026 à 14:32']);
  const shell = vi.fn((e: KeyboardEvent) => e.defaultPrevented); // the panel's own Escape (app/hooks.ts)
  addEventListener('keydown', shell);
  await userEvent.keyboard('{Escape}');
  expect(tip.hidden).toBe(true);
  expect(shell).toHaveLastReturnedWith(true); // handled: the panel stays open
  await userEvent.keyboard('{Escape}');
  expect(shell).toHaveLastReturnedWith(false); // no tip shown: the next Escape is the panel's
  removeEventListener('keydown', shell);
  await userEvent.tab();
  expect(tip.textContent).toBe('Absence : 2 min');
  expect(screen.getByRole('img', { name: 'Absence : 2 min' })).toBe(document.activeElement);
  act(() => document.activeElement!.setAttribute('data-tip', 'Absence : 3 min'));
  await act(async () => {}); // the MutationObserver's records
  expect(tip.textContent).toBe('Absence : 3 min');
  await userEvent.tab();
  expect(tip.hidden).toBe(true);
});
