// @vitest-environment happy-dom
// Floating: placed next to its button, closed by Escape, a click outside or a resize, in a portal; its surface and its fit.
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, test, vi } from 'vitest';
import { Floating } from '..';

describe('Floating', () => {
  function Window({ onClose, onPlace }: { onClose: () => void; onPlace?: (s: { width: number }) => void }) {
    const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
    return (
      <>
        <p>ailleurs</p>
        <button ref={setAnchor} type="button">
          GIF
        </button>
        {anchor && (
          <Floating anchor={anchor} onClose={onClose} onPlace={onPlace} maxW={300} role="dialog" aria-label="GIF">
            <p>dedans</p>
          </Floating>
        )}
      </>
    );
  }

  test('placed next to its button, at most maxW wide', () => {
    const onPlace = vi.fn();
    render(<Window onClose={vi.fn()} onPlace={onPlace} />);
    const win = screen.getByRole('dialog', { name: 'GIF' });
    expect(win.style.width).toBe('300px');
    expect(onPlace).toHaveBeenCalledWith(expect.objectContaining({ width: 300 }));
  });
  test('Escape closes it', async () => {
    const onClose = vi.fn();
    render(<Window onClose={onClose} />);
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
  });
  test('a click outside closes it; inside it or on its button, not', async () => {
    const onClose = vi.fn();
    render(<Window onClose={onClose} />);
    await userEvent.click(screen.getByText('dedans'));
    await userEvent.click(screen.getByRole('button', { name: 'GIF' }));
    expect(onClose).not.toHaveBeenCalled();
    await userEvent.click(screen.getByText('ailleurs'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
  test('a resize of the panel closes it', () => {
    const onClose = vi.fn();
    render(<Window onClose={onClose} />);
    window.dispatchEvent(new Event('resize'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
  test('portal: rendered in <body>', () => {
    const anchor = document.body.appendChild(document.createElement('button'));
    const { container } = render(
      <Floating anchor={anchor} onClose={vi.fn()} portal className="gif-pop">
        x
      </Floating>,
    );
    expect(container.querySelector('.gif-pop')).toBeNull();
    expect(document.body.querySelector(':scope > .gif-pop')).not.toBeNull();
    anchor.remove();
  });
});

test('Floating: its surface .pop, with its own class', () => {
  const anchor = document.body.appendChild(document.createElement('button'));
  render(
    <Floating anchor={anchor} onClose={vi.fn()} className="gif-pop" role="dialog" aria-label="GIF">
      x
    </Floating>,
  );
  expect(screen.getByRole('dialog', { name: 'GIF' }).className).toBe('pop gif-pop');
  anchor.remove();
});

test("Floating surface: its own, the theme's; opened from the glass, the glass tone's", () => {
  const anchor = document.body.appendChild(document.createElement('button'));
  const { unmount } = render(
    <Floating anchor={anchor} onClose={vi.fn()} surface className="rt-colour" role="dialog" aria-label="Couleur">
      x
    </Floating>,
  );
  expect(screen.getByRole('dialog', { name: 'Couleur' }).className).toBe('pop pop-surface rt-colour');
  unmount();
  anchor.classList.add('glass');
  render(
    <Floating anchor={anchor} onClose={vi.fn()} surface role="dialog" aria-label="Couleur">
      x
    </Floating>,
  );
  expect(screen.getByRole('dialog', { name: 'Couleur' }).className).toBe('pop pop-surface glass-tone');
  anchor.remove();
});

test('Floating opened from a window (its anchor, or `from`, in a .modal): over it; elsewhere, at its own depth', () => {
  const win = document.body.appendChild(document.createElement('div'));
  win.className = 'modal';
  const inside = win.appendChild(document.createElement('button'));
  const outside = document.body.appendChild(document.createElement('span'));
  const { unmount } = render(
    <Floating anchor={inside} onClose={vi.fn()} portal role="menu">
      x
    </Floating>,
  );
  expect(screen.getByRole('menu').className).toBe('pop over-window');
  unmount();
  const r = render(
    <Floating anchor={outside} from={inside} onClose={vi.fn()} portal role="menu">
      x
    </Floating>,
  );
  expect(screen.getByRole('menu').className).toBe('pop over-window');
  r.unmount();
  render(
    <Floating anchor={outside} onClose={vi.fn()} portal role="menu">
      x
    </Floating>,
  );
  expect(screen.getByRole('menu').className).toBe('pop');
  win.remove();
  outside.remove();
});

test("Floating fit: its height its content's, at most maxH", () => {
  const anchor = document.body.appendChild(document.createElement('button'));
  const tall = vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(90);
  const { unmount } = render(
    <Floating anchor={anchor} onClose={vi.fn()} fit maxW={200} maxH={300} role="menu">
      x
    </Floating>,
  );
  expect(screen.getByRole('menu').style.height).toBe('90px');
  unmount();
  render(
    <Floating anchor={anchor} onClose={vi.fn()} fit maxW={200} maxH={60} role="menu">
      x
    </Floating>,
  );
  expect(screen.getByRole('menu').style.height).toBe('60px');
  tall.mockRestore();
  anchor.remove();
});
