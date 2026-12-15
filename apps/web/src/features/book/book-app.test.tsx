// @vitest-environment happy-dom
// The app's entry: « Chargement… » while the books' store opens, and meanwhile the welcome animation's engine on its
// way, with the scope's own « Animation d'accueil » setting.
import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BookApp } from './BookApp';
import { resetSettings, saveSettings } from './settings';

const scope = vi.hoisted(() => ({ now: 'http://s|a' }));
vi.mock('../apps/api', async importOriginal => ({
  ...(await importOriginal<typeof import('../apps/api')>()),
  useAppsScope: () => scope.now,
}));
vi.mock('./storage', async importOriginal => ({
  ...(await importOriginal<typeof import('./storage')>()),
  booksOf: () => new Promise(() => {}),
}));
vi.mock('./preview', async importOriginal => ({
  ...(await importOriginal<typeof import('./preview')>()),
  warmWelcome: vi.fn(),
}));
const { warmWelcome } = await import('./preview');

afterEach(() => {
  localStorage.clear();
  resetSettings();
  vi.mocked(warmWelcome).mockClear();
});

describe('BookApp', () => {
  it('warms the welcome’s engine while the store opens, with the scope’s setting', async () => {
    await act(async () => void render(<BookApp />));
    expect(screen.getByText('Chargement…')).toBeTruthy();
    expect(warmWelcome).toHaveBeenCalledWith(true);
  });

  it('does not when « Animation d’accueil » is off, nor before the scope is known', async () => {
    saveSettings('http://s|b', { splash: false });
    scope.now = 'http://s|b';
    const view = await act(async () => render(<BookApp />));
    expect(screen.getByText('Chargement…')).toBeTruthy();
    expect(warmWelcome).toHaveBeenCalledWith(false);
    view.unmount();
    vi.mocked(warmWelcome).mockClear();
    scope.now = '';
    await act(async () => void render(<BookApp />));
    expect(warmWelcome).not.toHaveBeenCalled();
  });
});
