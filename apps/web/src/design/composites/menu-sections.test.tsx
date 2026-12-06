// @vitest-environment happy-dom
// A menu in titled sections (MenuSection: a group named by its title), led by a choice (Segmented `menu`: its options
// the menu's radio items — Up and Down reach them as the menu's items, Left and Right change the choice), and a
// Floating that hugs its content (`fit` + `hug`: its width its content's, at most maxW).
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { Floating, Menu, MenuItem, MenuSection, Segmented } from '..';

afterEach(cleanup);

const SCOPES = [
  { value: 'frame', label: 'Image' },
  { value: 'selection', label: 'Sélection' },
  { value: 'all', label: 'Toutes' },
] as const;
type Scope = (typeof SCOPES)[number]['value'];

function StripMenu({ onDelete = () => {} }: { onDelete?: () => void }) {
  const [scope, setScope] = useState<Scope>('selection');
  return (
    <Menu label="Actions sur les images" side="free">
      <MenuSection title="Appliquer à">
        <Segmented menu tone="glass" size="xs" value={scope} onChange={setScope} options={[...SCOPES]} />
      </MenuSection>
      <MenuSection title="Images 8 → 20">
        <MenuItem onClick={() => {}}>Dupliquer</MenuItem>
        <MenuItem onClick={onDelete}>Supprimer</MenuItem>
      </MenuSection>
    </Menu>
  );
}

describe('MenuSection', () => {
  test('a group named by its title, its items inside', () => {
    render(<StripMenu />);
    const section = screen.getByRole('group', { name: 'Images 8 → 20' });
    expect(section.classList.contains('menu-section')).toBe(true);
    expect(section.querySelector('.menu-section-title')?.textContent).toBe('Images 8 → 20');
    expect([...section.querySelectorAll('[role="menuitem"]')].map(b => b.textContent)).toEqual([
      'Dupliquer',
      'Supprimer',
    ]);
  });
});

describe('Segmented in a menu', () => {
  test('its options are the menu’s radio items, the chosen one checked', async () => {
    render(<StripMenu />);
    const radios = screen.getAllByRole('menuitemradio');
    expect(radios.map(r => `${r.textContent}:${r.getAttribute('aria-checked')}`)).toEqual([
      'Image:false',
      'Sélection:true',
      'Toutes:false',
    ]);
    expect(radios.every(r => !r.hasAttribute('aria-pressed'))).toBe(true);
    await userEvent.click(screen.getByRole('menuitemradio', { name: 'Toutes' }));
    expect(screen.getByRole('menuitemradio', { name: 'Toutes' }).getAttribute('aria-checked')).toBe('true');
    expect(screen.getByRole('group', { name: 'Appliquer à' }).querySelector('.seg-group.in-menu .glide')).toBeTruthy();
  });

  test('Up and Down are the menu’s; Left and Right change the choice', async () => {
    const onDelete = vi.fn();
    render(<StripMenu onDelete={onDelete} />);
    screen.getByRole('menuitemradio', { name: 'Sélection' }).focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(screen.getByRole('menuitemradio', { name: 'Toutes' }).getAttribute('aria-checked')).toBe('true');
    expect(document.activeElement).toBe(screen.getByRole('menuitemradio', { name: 'Toutes' }));
    await userEvent.keyboard('{ArrowDown}');
    expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: 'Dupliquer' }));
    await userEvent.keyboard('{ArrowUp}{ArrowUp}');
    expect(document.activeElement).toBe(screen.getByRole('menuitemradio', { name: 'Sélection' }));
    // the choice did not move with Up and Down
    expect(screen.getByRole('menuitemradio', { name: 'Toutes' }).getAttribute('aria-checked')).toBe('true');
    await userEvent.keyboard('{ArrowLeft}');
    expect(screen.getByRole('menuitemradio', { name: 'Image' }).getAttribute('aria-checked')).toBe('true');
    expect(onDelete).not.toHaveBeenCalled();
  });
});

describe('Floating hug', () => {
  test('its width its content’s, at most maxW', () => {
    const anchor = document.createElement('button');
    document.body.append(anchor);
    const rect = (width: number) => () => ({ width, height: 20, top: 0, left: 0, right: width, bottom: 20 }) as DOMRect;
    const original = HTMLElement.prototype.getBoundingClientRect;
    HTMLElement.prototype.getBoundingClientRect = function (this: HTMLElement) {
      return this.classList.contains('pop') ? rect(this.style.width === 'max-content' ? 180 : 0)() : rect(40)();
    };
    try {
      const { rerender } = render(
        <Floating anchor={anchor} onClose={() => {}} fit hug maxW={300} className="kit-hug">
          <Menu label="m" side="free">
            <MenuItem onClick={() => {}}>Un</MenuItem>
          </Menu>
        </Floating>,
      );
      const pop = document.querySelector<HTMLElement>('.kit-hug')!;
      expect(pop.style.width).toBe('180px');
      rerender(
        <Floating anchor={anchor} onClose={() => {}} fit hug maxW={120} className="kit-hug">
          <Menu label="m" side="free">
            <MenuItem onClick={() => {}}>Un</MenuItem>
          </Menu>
        </Floating>,
      );
      expect(document.querySelector<HTMLElement>('.kit-hug')!.style.width).toBe('120px');
    } finally {
      HTMLElement.prototype.getBoundingClientRect = original;
      anchor.remove();
    }
  });
});
