// @vitest-environment happy-dom
// The Navigateur's address field and its bookmarks as suggestions (openspec: add-browser-app, « Signets et
// suggestions »): a combobox tied to its listbox (aria-controls, aria-activedescendant on the option chosen); ↑ ↓
// choose round, none chosen at first; Maj+Suppr removes the one chosen; Échap closes; a click on one opens it, the
// focus kept in the field.
import { fireEvent, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';
import { AddressField } from './AddressField';

const MARKS = ['https://a.example/', 'https://b.example/'];
const field = () => screen.getByRole('combobox', { name: 'Adresse du site' });
const list = () => document.querySelector<HTMLElement>('[role="listbox"]')!;
const chosen = () => screen.queryAllByRole('option').map(o => o.getAttribute('aria-selected'));

test('the field tied to its list: none chosen, then ↑ ↓ round, the chosen one its active descendant', async () => {
  const user = userEvent.setup();
  render(<AddressField address={null} bookmarks={MARKS} onOpen={() => null} onRemove={() => undefined} />);
  expect([list().hidden, list().getAttribute('aria-label')]).toEqual([true, 'Signets']);
  expect(field().getAttribute('aria-expanded')).toBe('false');
  await user.click(field());
  expect(list().hidden).toBe(false);
  expect(field().getAttribute('aria-expanded')).toBe('true');
  expect(field().getAttribute('aria-controls')).toBe(list().id);
  expect(chosen()).toEqual(['false', 'false']);
  expect(field().hasAttribute('aria-activedescendant')).toBe(false);
  await user.keyboard('{ArrowUp}');
  expect(chosen()).toEqual(['false', 'true']);
  const options = screen.getAllByRole('option');
  expect(field().getAttribute('aria-activedescendant')).toBe(options[1]!.id);
  expect(options[1]!.className).toBe('browser-suggestion on');
  await user.keyboard('{ArrowDown}');
  expect(chosen()).toEqual(['true', 'false']);
  expect(field().getAttribute('aria-activedescendant')).toBe(options[0]!.id);
  await user.keyboard('{Escape}');
  expect(list().hidden).toBe(true);
  expect(field().hasAttribute('aria-activedescendant')).toBe(false);
});

test('Maj+Suppr removes the one chosen; a click on one opens it, the focus kept in the field', async () => {
  const user = userEvent.setup();
  const onRemove = vi.fn(),
    onOpen = vi.fn(() => null);
  render(<AddressField address={null} bookmarks={MARKS} onOpen={onOpen} onRemove={onRemove} />);
  await user.click(field());
  await user.keyboard('{ArrowDown}{Shift>}{Delete}{/Shift}');
  expect(onRemove).toHaveBeenCalledWith('https://a.example/');
  const clicked = !fireEvent.mouseDown(screen.getAllByRole('option')[1]!);
  expect(clicked).toBe(true); // its default prevented: the field keeps the focus
  expect(onOpen).toHaveBeenCalledWith('https://b.example/');
  expect(document.activeElement).toBe(field());
});
