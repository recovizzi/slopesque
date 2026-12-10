// @vitest-environment happy-dom
// Menu: at the right of its button with a shortcut per item, its items, its arrows, a set's choice ticked.
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, test, vi } from 'vitest';
import { Menu, MenuItem } from '..';

describe('Menu at the right, shortcuts', () => {
  test('side="right" and an item shortcut in a <kbd>', () => {
    const html = renderToStaticMarkup(
      <Menu side="right" label="Listes">
        <MenuItem icon="listBullet" keys="- " onClick={() => {}}>
          Liste à puces
        </MenuItem>
      </Menu>,
    );
    expect(html).toContain('class="menu right"');
    expect(html).toMatch(/Liste à puces<kbd class="menu-keys">- <\/kbd>/);
  });
});

describe('MenuItem checked', () => {
  test('a choice of a set: menuitemradio, the chosen one ticked, the arrows go through them', async () => {
    const onClick = vi.fn();
    render(
      <Menu label="Trier">
        <MenuItem checked onClick={onClick}>
          Plus récents d’abord
        </MenuItem>
        <MenuItem checked={false} onClick={onClick}>
          GIF d’abord
        </MenuItem>
      </Menu>,
    );
    const [first, second] = screen.getAllByRole('menuitemradio');
    expect(first!.getAttribute('aria-checked')).toBe('true');
    expect(second!.getAttribute('aria-checked')).toBe('false');
    expect(first!.querySelector('.menu-check')).toBeTruthy();
    expect(second!.querySelector('.menu-check')).toBeNull();
    first!.focus();
    await userEvent.keyboard('{ArrowDown}');
    expect(document.activeElement).toBe(second);
    await userEvent.click(second!);
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});

describe('Menu', () => {
  const menu = (side?: 'top' | 'bottom') =>
    render(
      <Menu label="Ajouter" side={side} className="choice-menu">
        <MenuItem onClick={vi.fn()}>Image</MenuItem>
        <MenuItem disabled onClick={vi.fn()}>
          GIF
        </MenuItem>
        <MenuItem onClick={vi.fn()}>Sticker</MenuItem>
      </Menu>,
    );
  test('its classes: above its button by default, below with side="bottom"', () => {
    const { unmount } = menu();
    expect(screen.getByRole('menu').className).toBe('menu choice-menu');
    unmount();
    menu('bottom');
    expect(screen.getByRole('menu', { name: 'Ajouter' }).className).toBe('menu bottom choice-menu');
  });
  test('Down, Up, Home, End go through its items, the disabled ones skipped', async () => {
    menu();
    const [image, sticker] = ['Image', 'Sticker'].map(name => screen.getByRole('menuitem', { name }));
    image.focus();
    await userEvent.keyboard('{ArrowDown}');
    expect(document.activeElement).toBe(sticker);
    await userEvent.keyboard('{ArrowDown}');
    expect(document.activeElement).toBe(image);
    await userEvent.keyboard('{ArrowUp}');
    expect(document.activeElement).toBe(sticker);
    await userEvent.keyboard('{Home}');
    expect(document.activeElement).toBe(image);
    await userEvent.keyboard('{End}');
    expect(document.activeElement).toBe(sticker);
  });
});
