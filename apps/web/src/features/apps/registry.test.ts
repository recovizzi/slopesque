// @vitest-environment happy-dom
// The registry's entries: each app's view loads from the top of its folder, and the apps that tidy their storage
// without being open (Ma Petite Histoire) give their housekeeping, loaded apart from their view.
import { describe, expect, it } from 'vitest';
import { loaderOf } from './registry';

describe('the registry', () => {
  it('loads Ma Petite Histoire’s entry, and its housekeeping', async () => {
    const l = loaderOf('book');
    expect((await l.load()).default.name).toBe('BookApp');
    expect(l.housekeep).toBeTypeOf('function');
  });
});
