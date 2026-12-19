// @vitest-environment happy-dom
// The registry's entries: each app has a view loader, and the apps that tidy their storage without being open
// (Ma Petite Histoire) give their housekeeping, a function apart from their view. Ma Petite Histoire's entry and
// housekeeping are loaded for real, their heavy modules mocked: a wrong path or a missing export fails here.
import { describe, expect, it, vi } from 'vitest';
import { APPS } from './catalog';
import { loaderOf } from './registry';

const book = vi.hoisted(() => ({ BookApp: () => null, housekeep: vi.fn(() => Promise.resolve()) }));
vi.mock('../book/BookApp', () => ({ BookApp: book.BookApp }));
vi.mock('../book/housekeep', () => ({ housekeep: book.housekeep }));

describe('the registry', () => {
  it('gives every app of the catalogue a view loader', () => {
    for (const a of APPS) expect(loaderOf(a.id).load).toBeTypeOf('function');
  });

  it('loads Ma Petite Histoire’s view as its module’s BookApp', async () => {
    expect((await loaderOf('book').load()).default).toBe(book.BookApp);
  });

  it('gives Ma Petite Histoire’s entry its housekeeping, which runs its module’s', async () => {
    const ctx = { scope: 's', dot: () => {} };
    await loaderOf('book').housekeep!(ctx);
    expect(book.housekeep).toHaveBeenCalledWith(ctx);
  });
});
