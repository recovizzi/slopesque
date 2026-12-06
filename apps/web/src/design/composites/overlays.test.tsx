// @vitest-environment happy-dom
// What opens over the rest closes as a player expects: Escape, a click outside; not a click inside (Modal, Popover with
// its Menu, Floating; their hooks useEscape and useDismiss).
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useRef, useState, type ReactNode } from 'react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { Button, Floating, Menu, MenuItem, Modal, ModalButtons, Popover, useDismiss } from '..';
import { useEscape } from '../hooks';

afterEach(cleanup);

describe('Modal', () => {
  const open = (onClose = vi.fn(), escape?: boolean) => {
    render(
      <Modal title="Retirer ce salon ?" onClose={onClose} closeButton escape={escape}>
        <p>Il n'est pas supprimé du serveur.</p>
        <ModalButtons>
          <Button onClick={() => undefined}>Retirer</Button>
        </ModalButtons>
      </Modal>,
    );
    return onClose;
  };
  test('a dialog named by its title', () => {
    open();
    expect(screen.getByRole('dialog', { name: 'Retirer ce salon ?' }).getAttribute('aria-modal')).toBe('true');
  });
  test('Escape closes it', async () => {
    const onClose = open();
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
  });
  test('a click outside it (its backdrop) closes it; a click inside does not', async () => {
    const onClose = open();
    await userEvent.click(screen.getByText("Il n'est pas supprimé du serveur."));
    await userEvent.click(screen.getByRole('button', { name: 'Retirer' }));
    expect(onClose).not.toHaveBeenCalled();
    await userEvent.click(document.querySelector('.modal-backdrop')!);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
  test('its ✕ closes it', async () => {
    const onClose = open();
    await userEvent.click(screen.getByRole('button', { name: 'Fermer' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
  test('escape={false}: Escape is left to its owner', async () => {
    const onClose = open(vi.fn(), false);
    await userEvent.keyboard('{Escape}');
    expect(onClose).not.toHaveBeenCalled();
  });
  test('Escape closes only the window above: a Floating over the Modal closes, the Modal stays open', async () => {
    const floating = vi.fn();
    const anchor = document.body.appendChild(document.createElement('button'));
    const onClose = open();
    render(
      <Floating anchor={anchor} onClose={floating}>
        GIF
      </Floating>,
    );
    await userEvent.keyboard('{Escape}');
    expect(floating).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
    anchor.remove();
  });
});

describe('Popover and Menu', () => {
  function Plus({ onPick }: { onPick: (what: string) => void }) {
    const [open, setOpen] = useState(false);
    const close = () => setOpen(false);
    return (
      <div>
        <p>ailleurs</p>
        <Popover
          open={open}
          onClose={close}
          trigger={
            <Button aria-expanded={open} onClick={() => setOpen(!open)}>
              Ajouter
            </Button>
          }
        >
          <Menu label="Ajouter">
            <MenuItem
              icon="gif"
              onClick={() => {
                onPick('GIF');
                close();
              }}
            >
              GIF
            </MenuItem>
            <MenuItem disabled onClick={() => onPick('Sticker')}>
              Sticker
            </MenuItem>
            <MenuItem icon="file" disabled tip="Pas pendant une modification." onClick={() => onPick('Fichier')}>
              Fichier
            </MenuItem>
          </Menu>
        </Popover>
      </div>
    );
  }
  const menu = () => screen.queryByRole('menu', { name: 'Ajouter' });

  test('its trigger opens and closes it', async () => {
    render(<Plus onPick={vi.fn()} />);
    expect(menu()).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Ajouter' }));
    expect(menu()).not.toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Ajouter' }));
    expect(menu()).toBeNull();
  });
  test('Escape closes it', async () => {
    render(<Plus onPick={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: 'Ajouter' }));
    await userEvent.keyboard('{Escape}');
    expect(menu()).toBeNull();
  });
  test('a click outside closes it; a click on its menu does not', async () => {
    render(<Plus onPick={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: 'Ajouter' }));
    await userEvent.click(menu()!);
    expect(menu()).not.toBeNull();
    await userEvent.click(screen.getByText('ailleurs'));
    expect(menu()).toBeNull();
  });
  test('an item does its action; a disabled one does nothing', async () => {
    const onPick = vi.fn();
    render(<Plus onPick={onPick} />);
    await userEvent.click(screen.getByRole('button', { name: 'Ajouter' }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'Sticker' }));
    expect(onPick).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('menuitem', { name: 'GIF' }));
    expect(onPick).toHaveBeenCalledWith('GIF');
    expect(menu()).toBeNull();
  });
  test('a disabled item with a tip says why: focusable, described, its click ignored', async () => {
    const onPick = vi.fn();
    render(<Plus onPick={onPick} />);
    await userEvent.click(screen.getByRole('button', { name: 'Ajouter' }));
    const file = screen.getByRole('menuitem', { name: 'Fichier' });
    expect(file.getAttribute('aria-disabled')).toBe('true');
    expect(file.dataset.tip).toBe('Pas pendant une modification.');
    expect(document.getElementById(file.getAttribute('aria-describedby')!)!.textContent).toBe(
      'Pas pendant une modification.',
    );
    await userEvent.click(file);
    expect(onPick).not.toHaveBeenCalled();
    expect(menu()).not.toBeNull();
    // the arrows reach it (the tip shows on focus), not the item disabled without a reason
    screen.getByRole('menuitem', { name: 'GIF' }).focus();
    await userEvent.keyboard('{ArrowDown}');
    expect(document.activeElement).toBe(file);
  });
});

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

describe('useEscape, useDismiss', () => {
  function Panel({ onClose, on = true }: { onClose: () => void; on?: boolean }) {
    const ref = useRef<HTMLDivElement>(null);
    useDismiss(ref, onClose, on);
    return (
      <>
        <p>ailleurs</p>
        <div ref={ref}>dedans</div>
      </>
    );
  }
  test('useDismiss: Escape and a pointer down outside; not inside', async () => {
    const onClose = vi.fn();
    render(<Panel onClose={onClose} />);
    await userEvent.click(screen.getByText('dedans'));
    expect(onClose).not.toHaveBeenCalled();
    await userEvent.click(screen.getByText('ailleurs'));
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(2);
  });
  test('off: nothing closes', async () => {
    const onClose = vi.fn();
    render(<Panel onClose={onClose} on={false} />);
    await userEvent.click(screen.getByText('ailleurs'));
    await userEvent.keyboard('{Escape}');
    expect(onClose).not.toHaveBeenCalled();
  });
  test('useEscape: an Escape already handled is left alone', async () => {
    const onClose = vi.fn();
    const Esc = () => {
      useEscape(onClose);
      return null;
    };
    render(<Esc />);
    const handled = (e: KeyboardEvent) => e.preventDefault();
    document.addEventListener('keydown', handled, true); // a listener of the document that ran first
    await userEvent.keyboard('{Escape}');
    document.removeEventListener('keydown', handled, true);
    expect(onClose).not.toHaveBeenCalled();
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('Escape: one rule for what is layered', () => {
  const stage = (onPanel: () => void, children: ReactNode) => {
    // the shell's listener, on `window` as the real one
    const shell = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) onPanel();
    };
    addEventListener('keydown', shell);
    render(children);
    return () => removeEventListener('keydown', shell);
  };
  test('an open Popover takes Escape: the shell (the panel) never sees it', async () => {
    const onPanel = vi.fn();
    const off = stage(
      onPanel,
      <Popover trigger={<Button>Ajouter</Button>} open onClose={vi.fn()}>
        <p>dedans</p>
      </Popover>,
    );
    await userEvent.keyboard('{Escape}');
    expect(onPanel).not.toHaveBeenCalled();
    off();
  });
  test('with nothing open, Escape reaches the shell', async () => {
    const onPanel = vi.fn();
    const off = stage(onPanel, <p>rien</p>);
    await userEvent.keyboard('{Escape}');
    expect(onPanel).toHaveBeenCalledTimes(1);
    off();
  });
  test('only the piece opened last takes it, whatever the order of the effects', async () => {
    const below = vi.fn(),
      above = vi.fn(),
      onPanel = vi.fn();
    function Two({ top }: { top: boolean }) {
      useEscape(below);
      useEscape(above, top);
      return null;
    }
    const off = stage(onPanel, <Two top />);
    await userEvent.keyboard('{Escape}');
    expect(above).toHaveBeenCalledTimes(1);
    expect(below).not.toHaveBeenCalled();
    cleanup();
    expect(onPanel).not.toHaveBeenCalled();
    off();
  });
  test('closed, a piece gives Escape back to the one below', async () => {
    const below = vi.fn(),
      above = vi.fn();
    function Two({ top }: { top: boolean }) {
      useEscape(below);
      useEscape(above, top);
      return null;
    }
    const { rerender } = render(<Two top />);
    rerender(<Two top={false} />);
    await userEvent.keyboard('{Escape}');
    expect(below).toHaveBeenCalledTimes(1);
    expect(above).not.toHaveBeenCalled();
  });
});
