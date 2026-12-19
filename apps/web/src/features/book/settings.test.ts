// @vitest-environment happy-dom
// The Paramètres kept per server and account: the defaults, a broken or invalid value read as the defaults, a change
// kept and read back, another scope apart.
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  BookSettingsSchema,
  DEFAULT_SETTINGS,
  loadSettings,
  resetSettings,
  saveSettings,
  SETTINGS_KEY,
  useBookSettings,
} from './settings';

/** Every direct field of the object, removed one at a time: each must be refused. */
function requiredFields(schema: { safeParse(x: unknown): { success: boolean } }, value: Record<string, unknown>) {
  for (const key of Object.keys(value)) {
    const { [key]: _gone, ...rest } = value;
    expect(schema.safeParse(rest).success, `${key} is required`).toBe(false);
  }
  expect(schema.safeParse({ ...value, extra: 1 }).success, 'strict').toBe(false);
}

describe('the settings schema', () => {
  it('has settings by default, every field written, the author named', () => {
    expect(BookSettingsSchema.safeParse(DEFAULT_SETTINGS).success).toBe(true);
    expect(DEFAULT_SETTINGS.author.name).toBe('gente personne');
    requiredFields(BookSettingsSchema, DEFAULT_SETTINGS);
    expect(BookSettingsSchema.safeParse({ ...DEFAULT_SETTINGS, author: { name: '' } }).success).toBe(false);
  });
});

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
    act(() => saveSettings('s|me', { author: { name: 'Léa' }, autoBackup: true }));
    expect(result.current.author.name).toBe('Léa');
    resetSettings();
    expect(loadSettings('s|me')).toMatchObject({ author: { name: 'Léa' }, autoBackup: true, splash: true });
    expect(loadSettings('s|other')).toEqual(DEFAULT_SETTINGS);
  });
});
