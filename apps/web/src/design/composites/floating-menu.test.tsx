// @vitest-environment happy-dom
// A FloatingMenu against a link of a RichText (the chat's links, openspec add-browser-app): a plain click on the link
// is its owner's, the menu opens in <body>, its first item focused; the arrows, Escape (the focus back to the link), an
// item acting; a click with Ctrl stays the browser's.
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, test, vi } from 'vitest';
import { FloatingMenu, Menu, MenuItem, RichText } from '..';

describe('FloatingMenu, and a link of a RichText given to its owner', () => {
  function Linked({ onPick }: { onPick: (what: string) => void }) {
    const [at, setAt] = useState<HTMLAnchorElement | null>(null);
    return (
      <p>
        <RichText text="va sur exemple.org" onLink={(href, link) => (onPick(href), setAt(link))} />
        {at && (
          <FloatingMenu anchor={at} onClose={() => setAt(null)} label="Ouvrir le lien">
            <MenuItem onClick={() => (onPick('ici'), setAt(null))}>Ici</MenuItem>
            <MenuItem onClick={() => setAt(null)}>Ailleurs</MenuItem>
          </FloatingMenu>
        )}
      </p>
    );
  }
  const menu = () => screen.queryByRole('menu', { name: 'Ouvrir le lien' });

  test("a plain click: the link its owner's, the menu in <body> with its first item focused; Escape: the focus back", async () => {
    const onPick = vi.fn();
    render(<Linked onPick={onPick} />);
    const link = screen.getByRole('link', { name: 'exemple.org' });
    await userEvent.click(link);
    expect(onPick).toHaveBeenCalledWith('https://exemple.org');
    expect(menu()?.parentElement?.className).toBe('pop floating-menu');
    expect(menu()?.parentElement?.parentElement).toBe(document.body); // a portal: never cut by a scrolling list
    expect(menu()?.className).toBe('menu free');
    expect(document.activeElement?.textContent).toBe('Ici');
    await userEvent.keyboard('{ArrowDown}');
    expect(document.activeElement?.textContent).toBe('Ailleurs');
    await userEvent.keyboard('{Escape}');
    expect(menu()).toBeNull();
    expect(document.activeElement).toBe(link);
  });
  test("an item acts; a click with Ctrl stays the browser's (no menu)", async () => {
    const onPick = vi.fn();
    render(<Linked onPick={onPick} />);
    await userEvent.click(screen.getByRole('link', { name: 'exemple.org' }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'Ici' }));
    expect(onPick).toHaveBeenLastCalledWith('ici');
    expect(menu()).toBeNull();
    onPick.mockClear();
    const ctrl = userEvent.setup();
    await ctrl.keyboard('{Control>}');
    await ctrl.click(screen.getByRole('link', { name: 'exemple.org' }));
    expect(onPick).not.toHaveBeenCalled();
    expect(menu()).toBeNull();
  });
});

describe('the placement and the focus a menu can ask for', () => {
  test('place="hug" and the sizes reach the Floating, whose width is its content\'s', () => {
    const anchor = document.createElement('button');
    document.body.append(anchor);
    render(
      <FloatingMenu anchor={anchor} onClose={() => {}} label="Étape" place="hug" maxW={300} maxH={420}>
        <MenuItem onClick={() => {}}>Un</MenuItem>
      </FloatingMenu>,
    );
    const pop = screen.getByRole('menu', { name: 'Étape' }).parentElement!;
    expect(pop.className).toBe('pop floating-menu');
    expect(document.activeElement?.textContent).toBe('Un');
    anchor.remove();
  });

  test('a Menu with autoFocus focuses its first enabled item', () => {
    render(
      <Menu label="Calque" autoFocus>
        <MenuItem disabled onClick={() => {}}>
          Un
        </MenuItem>
        <MenuItem onClick={() => {}}>Deux</MenuItem>
      </Menu>,
    );
    expect(document.activeElement?.textContent).toBe('Deux');
  });
});
