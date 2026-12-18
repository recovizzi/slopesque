// @vitest-environment happy-dom
// The registry's entries: each app has a view loader, and the apps that tidy their storage without being open
// (Ma Petite Histoire) give their housekeeping, a function apart from their view. Neither is called here: calling the
// view's loader would load the whole app.
import { describe, expect, it } from 'vitest';
import { APPS } from './catalog';
import { loaderOf } from './registry';

describe('the registry', () => {
  it('gives every app of the catalogue a view loader', () => {
    for (const a of APPS) expect(loaderOf(a.id).load).toBeTypeOf('function');
  });

  it('gives Ma Petite Histoire’s entry its housekeeping', () => {
    expect(loaderOf('book').housekeep).toBeTypeOf('function');
  });
});
