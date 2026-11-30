// @vitest-environment happy-dom
// The image viewer's pieces (openspec add-image-viewer, ui-library): Lightbox (a named modal layer: its focus, Escape,
// a click on its backdrop only, fading out then onClosed), Toolbar (← → between its buttons) and IconButton's round,
// glass and tooltip variants, Glass (a block on that same surface).
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { Glass, IconButton, Lightbox, TextInput, Toolbar } from '..';

afterEach(cleanup);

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

describe('Toolbar', () => {
  test('a named toolbar; ← → (Home, End) go from one button to the next', async () => {
    render(
      <Toolbar label="Zoom" tone="glass">
        <IconButton icon="zoomOut" label="Dézoomer" />
        <IconButton icon="zoomIn" label="Zoomer" />
        <IconButton icon="fit" label="Recentrer" />
      </Toolbar>,
    );
    const bar = screen.getByRole('toolbar', { name: 'Zoom' });
    expect(bar.className).toBe('toolbar glass');
    screen.getByRole('button', { name: 'Dézoomer' }).focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Zoomer' }));
    await userEvent.keyboard('{ArrowLeft}{ArrowLeft}');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Recentrer' }));
    await userEvent.keyboard('{Home}');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Dézoomer' }));
  });
});

describe('Toolbar, vertical', () => {
  test('a column: aria-orientation, ↑ ↓ (not ← →) go from one button to the next', async () => {
    render(
      <Toolbar label="Rotation" orientation="vertical">
        <IconButton icon="rotateLeft" label="Tourner à gauche" />
        <IconButton icon="rotateRight" label="Tourner à droite" />
        <IconButton icon="reset" label="Remettre droit" />
      </Toolbar>,
    );
    const bar = screen.getByRole('toolbar', { name: 'Rotation' });
    expect(bar.getAttribute('aria-orientation')).toBe('vertical');
    expect(bar.className).toBe('toolbar vertical');
    screen.getByRole('button', { name: 'Tourner à gauche' }).focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Tourner à gauche' }));
    await userEvent.keyboard('{ArrowDown}');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Tourner à droite' }));
    await userEvent.keyboard('{ArrowUp}{ArrowUp}');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Remettre droit' }));
    await userEvent.keyboard('{Home}');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Tourner à gauche' }));
  });
});

describe('IconButton variants', () => {
  test('round, glass, its label in the library tooltip (no title)', () => {
    const html = renderToStaticMarkup(<IconButton icon="copy" label="Copier l'image" shape="round" tone="glass" tip />);
    expect(html).toContain('class="icon-btn round glass"');
    expect(html).toContain('data-tip="Copier l&#x27;image"');
    expect(html).not.toContain('title=');
  });
  test('by default: square, plain, the browser title', () => {
    const html = renderToStaticMarkup(<IconButton icon="close" label="Fermer" />);
    expect(html).toContain('class="icon-btn"');
    expect(html).toContain('title="Fermer"');
    expect(html).not.toContain('data-tip');
  });
});

describe('Glass', () => {
  test('a block on the glass surface, as the element asked, its own class kept', () => {
    const html = renderToStaticMarkup(
      <Glass as="form" className="viewer-reply" aria-label="Répondre">
        <TextInput placeholder="Répondre à l'image…" />
      </Glass>,
    );
    expect(html).toMatch(/^<form class="glass viewer-reply" aria-label="Répondre"><input placeholder=/);
    expect(renderToStaticMarkup(<Glass>la vue</Glass>)).toBe('<div class="glass">la vue</div>');
  });
});
