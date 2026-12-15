// @vitest-environment happy-dom
// Escape, one rule for what is layered (useEscape): the piece opened last takes it, alone, before the shell's listener
// on `window` (which closes the panel) — the bug of a layer's « ⋯ » menu closing the whole panel.
import { cleanup, render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { describe, expect, test, vi } from 'vitest';
import { Button, Popover } from '..';
import { escapeTaken, useEscape } from '../hooks';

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
  test('escapeTaken: whether a piece that takes Escape is open, for a layer that reads the key before it', () => {
    expect(escapeTaken()).toBe(false);
    const { rerender, unmount } = render(
      <Popover trigger={<Button>Ajouter</Button>} open onClose={vi.fn()}>
        <p>dedans</p>
      </Popover>,
    );
    expect(escapeTaken()).toBe(true);
    rerender(
      <Popover trigger={<Button>Ajouter</Button>} open={false} onClose={vi.fn()}>
        <p>dedans</p>
      </Popover>,
    );
    expect(escapeTaken()).toBe(false);
    unmount();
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
