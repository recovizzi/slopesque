// @vitest-environment happy-dom
// ContextMenu: right click (at the pointer), Shift+F10 and the Menu key (under the focused element, Escape gives the
// focus back), a long press by touch (and the click that ends it is swallowed), an item that acts and closes, a field
// that keeps the browser's menu, a danger item; `touchHold={false}`: a finger's long press opens neither it nor the
// browser's own, a right click still does.
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { ContextMenu, MenuItem, MenuSection } from '..';
import { TOUCH_HOLD_MS as HOLD_MS } from '../pointer-drag';

function Card({ onPick = () => {}, onClick = () => {} }: { onPick?: (what: string) => void; onClick?: () => void }) {
  return (
    <ContextMenu
      label="Actions de la page"
      items={close => (
        <>
          <MenuSection title="Page">
            <MenuItem onClick={() => (onPick('dupliquer'), close())}>Dupliquer</MenuItem>
          </MenuSection>
          <MenuSection title="Danger">
            <MenuItem danger onClick={() => (onPick('supprimer'), close())}>
              Supprimer
            </MenuItem>
          </MenuSection>
        </>
      )}
    >
      <button onClick={onClick}>Page 3</button>
      <input aria-label="Titre" />
    </ContextMenu>
  );
}
const menu = () => screen.queryByRole('menu', { name: 'Actions de la page' });

beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: true }));
afterEach(() => vi.useRealTimers());

test('a right click opens the menu in <body>, its first item focused; the point is its anchor', () => {
  render(<Card />);
  fireEvent.contextMenu(screen.getByRole('button', { name: 'Page 3' }), { clientX: 120, clientY: 80 });
  expect(menu()?.parentElement?.parentElement).toBe(document.body);
  expect(document.activeElement?.textContent).toBe('Dupliquer');
  expect(document.querySelector<HTMLElement>('.context-point')?.style.left).toBe('120px');
  expect(screen.getByRole('menuitem', { name: 'Supprimer' }).className).toBe('danger');
});

test('Shift+F10 on the focused card opens it, Escape closes it and the focus is back on the card', async () => {
  render(<Card />);
  const card = screen.getByRole('button', { name: 'Page 3' });
  card.focus();
  await userEvent.keyboard('{Shift>}{F10}{/Shift}');
  expect(menu()).not.toBeNull();
  await userEvent.keyboard('{ArrowDown}');
  expect(document.activeElement?.textContent).toBe('Supprimer');
  await userEvent.keyboard('{Escape}');
  expect(menu()).toBeNull();
  expect(document.activeElement).toBe(card);
  await userEvent.keyboard('{ContextMenu}');
  expect(menu()).not.toBeNull();
});

test('an item acts and closes the menu, the focus back', async () => {
  const onPick = vi.fn();
  render(<Card onPick={onPick} />);
  const card = screen.getByRole('button', { name: 'Page 3' });
  card.focus();
  fireEvent.contextMenu(card, { clientX: 5, clientY: 5 });
  await userEvent.click(screen.getByRole('menuitem', { name: 'Dupliquer' }));
  expect(onPick).toHaveBeenCalledWith('dupliquer');
  expect(menu()).toBeNull();
  expect(document.activeElement).toBe(card);
});

test('a long press by touch opens it, a short one does not; the click that ends the press is swallowed', () => {
  const onClick = vi.fn();
  render(<Card onClick={onClick} />);
  const card = screen.getByRole('button', { name: 'Page 3' });
  fireEvent.pointerDown(card, { pointerType: 'touch', clientX: 10, clientY: 10 });
  act(() => vi.advanceTimersByTime(HOLD_MS - 50));
  fireEvent.pointerUp(card, { pointerType: 'touch' });
  act(() => vi.advanceTimersByTime(200));
  expect(menu()).toBeNull();
  fireEvent.pointerDown(card, { pointerType: 'touch', clientX: 10, clientY: 10 });
  fireEvent.pointerMove(card, { pointerType: 'touch', clientX: 60, clientY: 10 });
  act(() => vi.advanceTimersByTime(HOLD_MS + 50));
  expect(menu()).toBeNull();
  fireEvent.pointerDown(card, { pointerType: 'touch', clientX: 10, clientY: 10 });
  act(() => vi.advanceTimersByTime(HOLD_MS + 50));
  expect(menu()).not.toBeNull();
  fireEvent.pointerUp(card, { pointerType: 'touch' });
  fireEvent.click(card);
  expect(onClick).not.toHaveBeenCalled();
});

test('a field keeps the browser’s menu; disabled opens nothing', () => {
  const { rerender } = render(<Card />);
  expect(fireEvent.contextMenu(screen.getByRole('textbox', { name: 'Titre' }), { clientX: 3, clientY: 3 })).toBe(true);
  expect(menu()).toBeNull();
  rerender(
    <ContextMenu label="Actions de la page" items={() => null} disabled>
      <button>Page 3</button>
    </ContextMenu>,
  );
  fireEvent.contextMenu(screen.getByRole('button', { name: 'Page 3' }), { clientX: 3, clientY: 3 });
  expect(menu()).toBeNull();
});

test('touchHold off: a finger’s long press opens nothing, the browser’s own held back; a right click, a pen open it', () => {
  render(
    <ContextMenu
      label="Actions de la page"
      touchHold={false}
      items={() => <MenuItem onClick={() => {}}>Dupliquer</MenuItem>}
    >
      <button>Page 3</button>
    </ContextMenu>,
  );
  const card = screen.getByRole('button', { name: 'Page 3' });
  fireEvent.pointerDown(card, { pointerType: 'touch', clientX: 10, clientY: 10 });
  act(() => vi.advanceTimersByTime(HOLD_MS + 50));
  expect(menu()).toBeNull();
  // the browser's own menu at the end of a long press: held back, ours not opened
  expect(fireEvent.contextMenu(card, { clientX: 10, clientY: 10 })).toBe(false);
  expect(menu()).toBeNull();
  fireEvent.pointerUp(card, { pointerType: 'touch' });
  fireEvent.contextMenu(card, { clientX: 10, clientY: 10 });
  expect(menu()).not.toBeNull();
  fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
  expect(menu()).toBeNull();
  fireEvent.pointerDown(card, { pointerType: 'pen', clientX: 10, clientY: 10 });
  act(() => vi.advanceTimersByTime(HOLD_MS + 50));
  expect(menu()).not.toBeNull();
});

test('in a window (a Modal), a menu opened at the pointer or under the element goes over the window', () => {
  render(
    <div className="modal">
      <Card />
    </div>,
  );
  const card = screen.getByRole('button', { name: 'Page 3' });
  fireEvent.contextMenu(card, { clientX: 20, clientY: 20 });
  expect(menu()?.closest('.pop')?.classList.contains('over-window')).toBe(true);
  fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
  card.focus();
  fireEvent.keyDown(card, { key: 'F10', shiftKey: true });
  expect(menu()?.closest('.pop')?.classList.contains('over-window')).toBe(true);
});
