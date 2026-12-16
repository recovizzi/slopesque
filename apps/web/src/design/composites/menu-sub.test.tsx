// @vitest-environment happy-dom
// MenuSub: a setting's row shows its value and opens its submenu in the menu's place — its field focused first, the
// menu's own items hidden —; back by its back row, Left arrow or Escape (the menu stays open, the row focused again);
// Right arrow opens it; Up and Down go through the shown items only, and leave a field's keys to it.
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { expect, test, vi } from 'vitest';
import { Button, MenuButton, MenuItem, MenuSub, NumberStepper } from '..';

function Sample({ onPick = vi.fn() }: { onPick?: (n: number) => void }) {
  const [size, setSize] = useState(12);
  return (
    <MenuButton
      label="Plus d’outils"
      trigger={(open, toggle) => (
        <Button aria-haspopup="menu" aria-expanded={open} onClick={toggle}>
          Plus
        </Button>
      )}
    >
      {close => (
        <>
          <MenuItem onClick={close}>Citation</MenuItem>
          <MenuSub label="Taille du texte" value={`${size} pt`}>
            <NumberStepper aria-label="Taille, en points" min={4} max={400} value={size} onChange={setSize} />
            {[10, 14].map(n => (
              <MenuItem key={n} checked={size === n} onClick={() => (onPick(n), setSize(n), close())}>
                {`${n} pt`}
              </MenuItem>
            ))}
          </MenuSub>
          <MenuItem onClick={close}>Annuler</MenuItem>
        </>
      )}
    </MenuButton>
  );
}

const open = async () => {
  await userEvent.click(screen.getByRole('button', { name: 'Plus' }));
  return screen.getByRole('menuitem', { name: /Taille du texte/ });
};

test('its row: its value at its right, a submenu to open', async () => {
  render(<Sample />);
  const row = await open();
  expect(row.getAttribute('aria-haspopup')).toBe('menu');
  expect(row.getAttribute('aria-expanded')).toBe('false');
  expect(row.querySelector('.menu-value')?.textContent).toBe('12 pt');
});

test('opened in the menu’s place, its field focused; a value typed is the new one; back by its back row', async () => {
  render(<Sample />);
  await userEvent.click(await open());
  expect(screen.queryByRole('menuitem', { name: 'Citation' })).toBeNull(); // hidden
  const group = screen.getByRole('group', { name: 'Taille du texte' });
  const field = screen.getByRole('spinbutton', { name: 'Taille, en points' });
  expect(group.contains(field)).toBe(true);
  expect(document.activeElement).toBe(field);
  await userEvent.clear(field);
  await userEvent.type(field, '13{Enter}');
  await userEvent.click(screen.getByRole('menuitem', { name: 'Retour — Taille du texte' }));
  const row = screen.getByRole('menuitem', { name: /Taille du texte/ });
  expect(row.querySelector('.menu-value')?.textContent).toBe('13 pt');
  expect(document.activeElement).toBe(row);
  expect(screen.getByRole('menuitem', { name: 'Citation' })).toBeTruthy();
});

test('Escape goes back to the menu, which stays open; a second Escape closes it', async () => {
  render(<Sample />);
  await userEvent.click(await open());
  await userEvent.keyboard('{Escape}');
  expect(screen.getByRole('menu')).toBeTruthy();
  expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: /Taille du texte/ }));
  await userEvent.keyboard('{Escape}');
  expect(screen.queryByRole('menu')).toBeNull();
});

test('Right arrow opens it; the field keeps Up and Down; Down from an item goes through the shown items; Left back', async () => {
  const onPick = vi.fn();
  render(<Sample onPick={onPick} />);
  const row = await open();
  row.focus();
  await userEvent.keyboard('{ArrowRight}');
  const field = screen.getByRole('spinbutton', { name: 'Taille, en points' });
  await userEvent.keyboard('{ArrowUp}');
  expect((field as HTMLInputElement).value).toBe('13');
  expect(document.activeElement).toBe(field);
  screen.getByRole('menuitemradio', { name: '10 pt' }).focus();
  await userEvent.keyboard('{ArrowDown}');
  expect(document.activeElement).toBe(screen.getByRole('menuitemradio', { name: '14 pt' }));
  await userEvent.keyboard('{ArrowDown}');
  expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: 'Retour — Taille du texte' }));
  await userEvent.keyboard('{ArrowLeft}');
  expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: /Taille du texte/ }));
  await userEvent.click(row);
  await userEvent.click(screen.getByRole('menuitemradio', { name: '14 pt' }));
  expect(onPick).toHaveBeenCalledWith(14);
  expect(screen.queryByRole('menu')).toBeNull();
});
