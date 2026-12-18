// The manifest read in its current form only: a version 1 is refused, never upgraded.
import { describe, expect, it } from 'vitest';
import { manifest } from '../test-support.js';
import { BookManifestSchema } from './manifest.js';

describe('the manifest’s forms', () => {
  it('reads the current form', () => {
    expect(BookManifestSchema.parse(manifest())).toEqual(manifest());
  });

  it('refuses a version 1 (no binding), never upgraded', () => {
    const { binding: _, ...v1 } = { ...manifest(), manifestVersion: 1 };
    expect(BookManifestSchema.safeParse(v1).success).toBe(false);
    expect(BookManifestSchema.safeParse({ ...v1, manifestVersion: 2 }).success).toBe(false);
  });
});
