// @vitest-environment happy-dom
// Ma Petite Histoire in the applications mode: its line of the catalogue, « Bientôt » until it is ready (openable in the
// development build when the device asks), its entry point at the top of its folder and its housekeeping apart.
import { afterEach, describe, expect, it } from 'vitest';
import { appOf, openable } from '../apps/catalog';
import { loaderOf } from '../apps/registry';

afterEach(() => localStorage.clear());

describe('Ma Petite Histoire, an app', () => {
  it('is in the catalogue with its name, icon, colour, memory, layout and sentence', () => {
    expect(appOf('book')).toEqual({
      id: 'book',
      name: 'Ma Petite Histoire',
      icon: 'book',
      hue: 258,
      status: 'soon',
      memory: 'device',
      lost: 'Rien n’est perdu : tes livres restent sur cet appareil.',
      layout: 'fill',
      foldChatBelow: 1400,
    });
  });

  it('opens only where « Bientôt » apps may (the development build, the device asking)', () => {
    expect(openable('book')).toBe(false);
    localStorage.setItem('slp-apps-try-soon', '1');
    expect(openable('book')).toBe(true);
  });

  it('loads its entry and its housekeeping', async () => {
    const l = loaderOf('book');
    expect((await l.load()).default.name).toBe('BookApp');
    expect(l.housekeep).toBeTypeOf('function');
  });
});
