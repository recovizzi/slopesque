// @vitest-environment happy-dom
// The Paramètres kept per server and account: the defaults, a broken or invalid value read as the defaults, a change
// kept and read back, another scope apart.
import { DEFAULT_SETTINGS } from '@slopesque/book';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { loadSettings, resetSettings, saveSettings, SETTINGS_KEY, useBookSettings } from './settings';

beforeEach(() => {
  localStorage.clear();
  resetSettings();
});

describe('the settings', () => {
  it('are the defaults when nothing, a broken JSON or an invalid value is kept', () => {
    expect(loadSettings('s|me')).toEqual(DEFAULT_SETTINGS);
    expect(DEFAULT_SETTINGS.author.name).toBe('gente personne');
    localStorage.setItem(SETTINGS_KEY + 's|me', '{not json');
    expect(loadSettings('s|me')).toEqual(DEFAULT_SETTINGS);
    localStorage.setItem(SETTINGS_KEY + 's|me', JSON.stringify({ ...DEFAULT_SETTINGS, splash: 'oui' }));
    expect(loadSettings('s|me')).toEqual(DEFAULT_SETTINGS);
  });

  it('keep a change for their scope only, followed by the view', () => {
    const { result } = renderHook(() => useBookSettings('s|me'));
    act(() => saveSettings('s|me', { author: { name: 'Rémi' }, autoBackup: true }));
    expect(result.current.author.name).toBe('Rémi');
    resetSettings();
    expect(loadSettings('s|me')).toMatchObject({ author: { name: 'Rémi' }, autoBackup: true, splash: true });
    expect(loadSettings('s|other')).toEqual(DEFAULT_SETTINGS);
  });
});
