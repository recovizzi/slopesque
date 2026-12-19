// @vitest-environment happy-dom
// RenameDialog: the current name in its field; « Renommer » (or Entrée) gives the name cleaned by the owner's rule,
// disabled when it is empty; « Annuler » and Escape cancel.
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';
import { RenameDialog } from '..';

const show = () => {
  const onRename = vi.fn();
  const onCancel = vi.fn();
  render(
    <RenameDialog
      title="Renommer le livre"
      label="Titre"
      value="Le lac"
      maxLength={20}
      clean={s => s.replace(/\s+/g, ' ').trim()}
      onRename={onRename}
      onCancel={onCancel}
    />,
  );
  return { onRename, onCancel, field: screen.getByRole('textbox', { name: 'Titre' }) };
};

test('the name typed, cleaned, given by « Renommer » or Entrée', async () => {
  const { onRename, field } = show();
  expect(screen.getByRole('dialog', { name: 'Renommer le livre' })).toBeTruthy();
  expect(field).toHaveProperty('value', 'Le lac');
  expect(field.getAttribute('maxlength')).toBe('20');
  await userEvent.clear(field);
  await userEvent.type(field, '  Le   grand lac {Enter}');
  expect(onRename).toHaveBeenCalledWith('Le grand lac');
});

test('empty, it cannot be kept; « Annuler » and Escape cancel', async () => {
  const { onRename, onCancel, field } = show();
  await userEvent.clear(field);
  await userEvent.type(field, '   ');
  expect(screen.getByRole('button', { name: 'Renommer' })).toHaveProperty('disabled', true);
  await userEvent.click(screen.getByRole('button', { name: 'Annuler' }));
  await userEvent.keyboard('{Escape}');
  expect(onCancel).toHaveBeenCalledTimes(2);
  expect(onRename).not.toHaveBeenCalled();
});
