// @vitest-environment happy-dom
// useEscape and useDismiss: what closes what is open.
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useRef } from 'react';
import { describe, expect, test, vi } from 'vitest';
import { useDismiss } from '.';
import { useEscape } from './hooks';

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
