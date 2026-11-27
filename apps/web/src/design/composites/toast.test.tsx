// @vitest-environment happy-dom
// Toast and Toaster (openspec ui-library, « Accessibilité des composants », « Erreurs visibles là où l'on agit »):
// announced (role status, or alert for an error), gone by itself after its duration (simulated clock) or by its ✕.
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
  test('it goes by itself after its duration (5 s by default), not before', () => {
    const onClose = vi.fn();
    render(<Toast onClose={onClose}>Info</Toast>);
    act(() => vi.advanceTimersByTime(4999));
    expect(onClose).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
  test('its own duration; 0: it stays', () => {
    const short = vi.fn(),
      stays = vi.fn();
    render(
      <>
        <Toast duration={1500} onClose={short}>
          Vite
        </Toast>
        <Toast duration={0} onClose={stays}>
          Reste
        </Toast>
      </>,
    );
    act(() => vi.advanceTimersByTime(1500));
    expect(short).toHaveBeenCalledTimes(1);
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
  test('its toasts in order; each one leaves at its time or by its ✕', () => {
    render(
      <Owner
        start={[
          { id: 1, message: 'Premier', duration: 1000 },
          { id: 2, message: 'Erreur', tone: 'danger' },
          { id: 3, message: 'Troisième', duration: 0 },
        ]}
      />,
    );
    const texts = () => [...document.querySelectorAll('.toaster .toast-text')].map(t => t.textContent);
    expect(texts()).toEqual(['Premier', 'Erreur', 'Troisième']);
    act(() => vi.advanceTimersByTime(1000));
    expect(texts()).toEqual(['Erreur', 'Troisième']);
    act(() => vi.advanceTimersByTime(4000));
    expect(texts()).toEqual(['Troisième']);
    fireEvent.click(screen.getByRole('button', { name: 'Fermer' }));
    expect(texts()).toEqual([]);
    expect(document.querySelector('.toaster')).not.toBeNull();
  });
});
