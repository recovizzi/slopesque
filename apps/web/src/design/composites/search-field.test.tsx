// @vitest-environment happy-dom
// SearchField: the clear button, Escape that clears (consumed) then gives the focus back, the shortcut that takes the
// focus (`/` not while typing elsewhere, Ctrl+F).
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { expect, test, vi } from 'vitest';
import { SearchField, type SearchFieldProps } from '..';

function Search(props: Partial<SearchFieldProps>) {
  const [text, setText] = useState(props.value ?? '');
  return (
    <>
      <button>avant</button>
      <input aria-label="autre" />
      <SearchField {...props} value={text} onChange={setText} />
    </>
  );
}
const field = () => screen.getByRole('searchbox', { name: 'Rechercher' }) as HTMLInputElement;

test('the clear button appears with text, empties the field and keeps the focus there', async () => {
  render(<Search />);
  expect(screen.queryByRole('button', { name: 'Effacer' })).toBeNull();
  await userEvent.type(field(), 'nuage');
  await userEvent.click(screen.getByRole('button', { name: 'Effacer' }));
  expect(field().value).toBe('');
  expect(document.activeElement).toBe(field());
});

test('Escape clears and is consumed; the next one goes on', async () => {
  const seen = vi.fn();
  document.addEventListener('keydown', seen);
  render(<Search value="nuage" />);
  field().focus();
  await userEvent.keyboard('{Escape}');
  expect(field().value).toBe('');
  expect(seen.mock.calls[0][0].defaultPrevented).toBe(true);
  await userEvent.keyboard('{Escape}');
  expect(seen.mock.calls[1][0].defaultPrevented).toBe(false);
  document.removeEventListener('keydown', seen);
});

test('the `/` shortcut takes the focus and Escape on the empty field gives it back', async () => {
  render(<Search shortcut="/" />);
  expect(screen.getByText('/').tagName).toBe('KBD');
  screen.getByRole('button', { name: 'avant' }).focus();
  await userEvent.keyboard('/');
  expect(document.activeElement).toBe(field());
  expect(field().value).toBe('');
  await userEvent.keyboard('{Escape}');
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'avant' }));
});

test('`/` is left alone while typing in another field; Ctrl+F always takes the focus', async () => {
  const { unmount } = render(<Search shortcut="/" />);
  await userEvent.click(screen.getByRole('textbox', { name: 'autre' }));
  await userEvent.keyboard('/');
  expect(document.activeElement).not.toBe(field());
  unmount();
  render(<Search shortcut="Ctrl+F" />);
  await userEvent.click(screen.getByRole('textbox', { name: 'autre' }));
  fireEvent.keyDown(document.activeElement!, { key: 'f', ctrlKey: true });
  expect(document.activeElement).toBe(field());
});

test('several shortcuts: each takes the focus, the first one shown', async () => {
  render(<Search shortcut={['/', 'Ctrl+F']} />);
  expect(screen.getByText('/').tagName).toBe('KBD');
  screen.getByRole('button', { name: 'avant' }).focus();
  await userEvent.keyboard('/');
  expect(document.activeElement).toBe(field());
  await userEvent.click(screen.getByRole('textbox', { name: 'autre' }));
  fireEvent.keyDown(document.activeElement!, { key: 'F', ctrlKey: true });
  expect(document.activeElement).toBe(field());
});
