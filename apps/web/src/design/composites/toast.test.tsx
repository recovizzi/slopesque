// @vitest-environment happy-dom
// Toast and Toaster (openspec ui-library, « Accessibilité des composants », « Erreurs visibles là où l'on agit », « Un
// Toast lisible, jamais sur l'information d'une scène »): announced (role status, or alert for an error), gone by
// itself after its duration, 3 s at most (simulated clock), or by its ✕; its sheet: opaque, above the stage's floor.
import { readFileSync } from 'node:fs';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { Toast, Toaster, type ToastItem } from '..';

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('Toast', () => {
  test('an information or a success is a status; an error an alert', () => {
    render(
      <>
        <Toast onClose={vi.fn()}>Info</Toast>
        <Toast tone="ok" onClose={vi.fn()}>
          Enregistré
        </Toast>
        <Toast tone="danger" onClose={vi.fn()}>
          Refusé
        </Toast>
      </>,
    );
    expect(screen.getAllByRole('status').map(t => [t.textContent, t.className])).toEqual([
      ['Info', 'toast'],
      ['Enregistré', 'toast ok'],
    ]);
    expect(screen.getByRole('alert').className).toBe('toast danger');
  });
  test('it goes by itself after its duration (3 s by default), not before', () => {
    const onClose = vi.fn();
    render(<Toast onClose={onClose}>Info</Toast>);
    act(() => vi.advanceTimersByTime(2999));
    expect(onClose).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
  test('its own duration, 3 s at most; 0 (a sample shown alone): it stays', () => {
    const short = vi.fn(),
      long = vi.fn(),
      stays = vi.fn();
    render(
      <>
        <Toast duration={1500} onClose={short}>
          Vite
        </Toast>
        <Toast duration={8000} onClose={long}>
          Long
        </Toast>
        <Toast duration={0} onClose={stays}>
          Reste
        </Toast>
      </>,
    );
    act(() => vi.advanceTimersByTime(1500));
    expect(short).toHaveBeenCalledTimes(1);
    act(() => vi.advanceTimersByTime(1499));
    expect(long).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1));
    expect(long).toHaveBeenCalledTimes(1);
    act(() => vi.advanceTimersByTime(60_000));
    expect(stays).not.toHaveBeenCalled();
  });
  test('its ✕ closes it', () => {
    const onClose = vi.fn();
    render(<Toast onClose={onClose}>Info</Toast>);
    fireEvent.click(screen.getByRole('button', { name: 'Fermer' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('Toaster', () => {
  function Owner({ start }: { start: ToastItem[] }) {
    const [toasts, setToasts] = useState(start);
    return <Toaster toasts={toasts} onClose={id => setToasts(t => t.filter(x => x.id !== id))} />;
  }
  test('its toasts in order; each one leaves at its time (3 s at most, none kept) or by its ✕', () => {
    render(
      <Owner
        start={[
          { id: 1, message: 'Premier', duration: 1000 },
          { id: 2, message: 'Erreur', tone: 'danger' },
          { id: 3, message: 'Troisième', duration: 0 },
          { id: 4, message: 'Long', duration: 8000 },
        ]}
      />,
    );
    const texts = () => [...document.querySelectorAll('.toaster .toast-text')].map(t => t.textContent);
    expect(texts()).toEqual(['Premier', 'Erreur', 'Troisième', 'Long']);
    act(() => vi.advanceTimersByTime(1000));
    expect(texts()).toEqual(['Erreur', 'Troisième', 'Long']);
    fireEvent.click(screen.getAllByRole('button', { name: 'Fermer' })[1]!);
    expect(texts()).toEqual(['Erreur', 'Long']);
    act(() => vi.advanceTimersByTime(2000));
    expect(texts()).toEqual([]);
    expect(document.querySelector('.toaster')).not.toBeNull();
  });
});

describe('toast.css', () => {
  // read from the package's folder, where the tests run
  const sheet = readFileSync('src/design/composites/toast.css', 'utf8'),
    tokens = readFileSync('src/design/tokens/tokens.css', 'utf8');
  const ruleIn = (text: string, sel: string) =>
    text.match(new RegExp(`(?:^|\\n)\\s*${sel.replace(/[.[\]]/g, '\\$&')} \\{([^}]*)\\}`))?.[1] ?? '';
  const rule = (sel: string) => ruleIn(sheet, sel),
    anchored = sheet.slice(sheet.indexOf('@supports (anchor-name: --toast-floor)'));
  test('a stage declares its floor; the toaster stands above it, centred, inside the panel; at the bottom without one', () => {
    // without anchor positioning (Firefox before it): the bottom of the panel
    const toaster = rule('.toaster');
    expect(toaster).toContain('position: fixed;');
    expect(toaster).toContain('left: 50%;');
    expect(toaster).toContain('bottom: var(--space-8);');
    // with it: above the stage's floor
    expect(ruleIn(anchored, '[data-toast-floor]')).toContain('anchor-name: --toast-floor;');
    expect(ruleIn(anchored, '[data-toast-floor] ~ [data-toast-floor]')).toContain('anchor-name: none;');
    const above = ruleIn(anchored, '.toaster');
    expect(above).toContain('position-anchor: --toast-floor;');
    expect(above).toContain('bottom: calc(anchor(--toast-floor top, var(--space-4)) + var(--space-4));');
    expect(above).toMatch(
      /left: clamp\(\s*calc\(var\(--toast-w\) \/ 2 \+ var\(--space-8\)\),\s*anchor\(--toast-floor center, 50%\),/,
    );
  });
  test('an opaque surface in every tone: the surface, or a tint mixed into it', () => {
    const toast = rule('.toast');
    expect(toast).toContain(
      'background: color-mix(in srgb, var(--toast-bg, var(--surface)) var(--toast-opacity), transparent);',
    );
    expect(toast).toContain('backdrop-filter: var(--toast-backdrop);');
    // opaque by default, and wherever the page behind could not be blurred
    expect(toast).toContain('--toast-opacity: 100%;');
    expect(toast).toContain('--toast-backdrop: none;');
    const noBlur = sheet.slice(sheet.indexOf('@supports not (backdrop-filter: blur(1px))'));
    expect(ruleIn(noBlur, '.toast')).toContain('--toast-opacity: 100%;');
    // its shadow and its tone's colour as custom properties (a surface's look applied in a few lines)
    expect(toast).toContain('--toast-shadow: var(--shadow);');
    expect(toast).toContain('box-shadow: var(--toast-shadow);');
    for (const t of ['ok', 'danger']) {
      expect(rule(`.toast.${t}`)).toContain(`--toast-tone: var(--${t});`);
      expect(rule(`.toast.${t}`)).toContain(`--toast-bg: var(--${t}-tint);`);
      expect(rule(`.toast.${t}`)).toContain('--toast-line: var(--toast-tone);');
    }
    for (const t of ['ok', 'danger'])
      expect(tokens).toContain(`--${t}-tint: color-mix(in srgb, var(--${t}) 14%, var(--surface));`);
  });
});
