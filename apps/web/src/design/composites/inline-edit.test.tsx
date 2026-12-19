// @vitest-environment happy-dom
// InlineEdit: Entrée or leaving the field keeps the name, cleaned (trimmed, or the owner's rule), and only when it
// changed (else the field shows the name again); a name changed from outside shows; in place (`onEnd`), Escape gives
// the old name back and ends the edit; a plain field leaves Escape alone.
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';
import { InlineEdit } from '..';

const field = () => screen.getByRole<HTMLInputElement>('textbox', { name: 'Nom' });

test('Entrée and leaving the field keep the name trimmed, only when it changed', async () => {
  const onCommit = vi.fn();
  const view = render(<InlineEdit aria-label="Nom" value="Foo" onCommit={onCommit} />);
  await userEvent.type(field(), ' {Enter}');
  expect(onCommit).not.toHaveBeenCalled();
  expect(field().value).toBe('Foo');
  await userEvent.clear(field());
  await userEvent.type(field(), '  Bar ');
  fireEvent.blur(field());
  expect(onCommit).toHaveBeenCalledWith('Bar');
  view.rerender(<InlineEdit aria-label="Nom" value="Baz" onCommit={onCommit} />);
  expect(field().value).toBe('Baz');
});

test('the owner’s rule; empty, the name comes back', async () => {
  const onCommit = vi.fn();
  render(<InlineEdit aria-label="Nom" value="Foo" clean={s => s.trim().slice(0, 3) || null} onCommit={onCommit} />);
  await userEvent.clear(field());
  await userEvent.type(field(), '   {Enter}');
  expect(onCommit).not.toHaveBeenCalled();
  expect(field().value).toBe('Foo');
  await userEvent.clear(field());
  await userEvent.type(field(), 'Barbe{Enter}');
  expect(onCommit).toHaveBeenCalledWith('Bar');
});

test('in place, Escape gives the old name back and ends; a plain field leaves Escape alone', async () => {
  const onCommit = vi.fn();
  const onEnd = vi.fn();
  const view = render(<InlineEdit aria-label="Nom" value="Foo" onCommit={onCommit} onEnd={onEnd} />);
  await userEvent.type(field(), 'd');
  const esc = fireEvent.keyDown(field(), { key: 'Escape' });
  expect(esc).toBe(false);
  expect(onEnd).toHaveBeenCalledTimes(1);
  expect(field().value).toBe('Foo');
  view.rerender(<InlineEdit aria-label="Nom" value="Foo" onCommit={onCommit} />);
  expect(fireEvent.keyDown(field(), { key: 'Escape' })).toBe(true);
  expect(onCommit).not.toHaveBeenCalled();
});
