// @vitest-environment happy-dom
// Ma Petite Histoire in the applications mode: its line of the catalogue, ready (openable by everyone, the device asking
// for the « Bientôt » apps or not); its entry and housekeeping are the registry's (apps/registry.test.ts).
import { afterEach, describe, expect, it } from 'vitest';
import { appOf, openable } from '../apps/catalog';

afterEach(() => localStorage.clear());

describe('Ma Petite Histoire, an app', () => {
  it('is in the catalogue with its name, icon, colour, memory, layout and sentence', () => {
    expect(appOf('book')).toEqual({
      id: 'book',
      name: 'Ma Petite Histoire',
      icon: 'book',
      hue: 258,
      status: 'ready',
      memory: 'device',
      lost: 'Rien n’est perdu : tes livres restent sur cet appareil.',
      layout: 'fill',
      foldChatBelow: 1400,
    });
  });

  it('opens without the « Bientôt » apps asked', () => {
    expect(localStorage.getItem('slp-apps-try-soon')).toBeNull();
    expect(openable('book')).toBe(true);
  });
});
