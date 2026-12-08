// @vitest-environment happy-dom
// MenuButton: its trigger told whether the menu is open and how to toggle it; the menu opens next to it, its items
// told how to close it; Escape closes it.
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';
import { Button, MenuButton, MenuItem } from '..';

function sample(onPick = vi.fn()) {
  render(
    <MenuButton
      label="Trier"
      trigger={(open, toggle) => (
        <Button aria-haspopup="menu" aria-expanded={open} onClick={toggle}>
          Trier
        </Button>
      )}
    >
      {close => (
        <MenuItem
          onClick={() => {
            onPick();
            close();
          }}
        >
          Par nom
        </MenuItem>
      )}
    </MenuButton>,
  );
  return onPick;
}

test('closed: the trigger says so, the menu is shown once opened and named by its label', async () => {
  sample();
  const trigger = screen.getByRole('button', { name: 'Trier' });
  expect(trigger.getAttribute('aria-expanded')).toBe('false');
  expect(screen.queryByRole('menu')).toBeNull();
  await userEvent.click(trigger);
  expect(trigger.getAttribute('aria-expanded')).toBe('true');
  expect(screen.getByRole('menu', { name: 'Trier' })).toBeTruthy();
});

test('an item closes it as it acts; Escape closes it too', async () => {
  const onPick = sample();
  const trigger = screen.getByRole('button', { name: 'Trier' });
  await userEvent.click(trigger);
  await userEvent.click(screen.getByRole('menuitem', { name: 'Par nom' }));
  expect(onPick).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole('menu')).toBeNull();
  await userEvent.click(trigger);
  expect(screen.getByRole('menu')).toBeTruthy();
  await userEvent.keyboard('{Escape}');
  expect(screen.queryByRole('menu')).toBeNull();
});
