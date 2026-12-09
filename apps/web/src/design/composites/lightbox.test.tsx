// @vitest-environment happy-dom
// Lightbox: a modal layer for a picture, its focus, Escape, its backdrop, fading out.
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi } from 'vitest';
import { Lightbox } from '..';

describe('Lightbox', () => {
  const open = (p: { onDismiss?: () => void; escape?: boolean; leaving?: boolean; onClosed?: () => void } = {}) => {
    const onDismiss = p.onDismiss ?? vi.fn();
    const r = render(
      <Lightbox label="Image de Léa" onDismiss={onDismiss} escape={p.escape} leaving={p.leaving} onClosed={p.onClosed}>
        <img alt="la vue" src="data:," />
        <button type="button">Zoomer</button>
        <button type="button">Fermer</button>
      </Lightbox>,
    );
    return { onDismiss, ...r };
  };
  test('a modal dialog named by its label, focused on opening', () => {
    open();
    const box = screen.getByRole('dialog', { name: 'Image de Léa' });
    expect(box.getAttribute('aria-modal')).toBe('true');
    expect(document.activeElement).toBe(box);
  });
  test('Escape dismisses it, unless escape={false} or already handled', async () => {
    const { onDismiss, unmount } = open();
    await userEvent.keyboard('{Escape}');
    expect(onDismiss).toHaveBeenCalledTimes(1);
    unmount();
    const off = open({ escape: false });
    await userEvent.keyboard('{Escape}');
    expect(off.onDismiss).not.toHaveBeenCalled();
    off.unmount();
    const handled = open();
    const first = (e: KeyboardEvent) => e.preventDefault();
    document.addEventListener('keydown', first, { capture: true });
    await userEvent.keyboard('{Escape}');
    document.removeEventListener('keydown', first, { capture: true });
    expect(handled.onDismiss).not.toHaveBeenCalled();
  });
  test('a click on its backdrop dismisses it; a click on what it shows does not', async () => {
    const { onDismiss } = open();
    await userEvent.click(screen.getByAltText('la vue'));
    await userEvent.click(screen.getByRole('button', { name: 'Zoomer' }));
    expect(onDismiss).not.toHaveBeenCalled();
    await userEvent.click(document.querySelector('.lightbox-scrim')!);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
  test('Tab goes round inside it', async () => {
    open();
    await userEvent.tab();
    expect(document.activeElement?.textContent).toBe('Zoomer');
    await userEvent.tab();
    await userEvent.tab();
    expect(document.activeElement?.textContent).toBe('Zoomer');
  });
  test('the focus goes back to its trigger once closed', () => {
    const trigger = document.body.appendChild(document.createElement('button'));
    trigger.focus();
    const { unmount } = open();
    expect(document.activeElement).not.toBe(trigger);
    unmount();
    expect(document.activeElement).toBe(trigger);
    trigger.remove();
  });
  test('leaving: it fades out, then onClosed', () => {
    vi.useFakeTimers();
    const onClosed = vi.fn();
    open({ leaving: true, onClosed });
    expect(document.querySelector('.lightbox.is-leaving')).not.toBeNull();
    expect(onClosed).not.toHaveBeenCalled();
    vi.advanceTimersByTime(250);
    expect(onClosed).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });
});
