// A manifest of an earlier version read as the current one.
import { describe, expect, it } from 'vitest';
import { manifest } from '../test-support.js';
import { BookManifestSchema, upgradeManifest } from './manifest.js';

describe('upgradeManifest', () => {
  it('reads a version 1 manifest as a hard book’s', () => {
    const { binding: _, ...v1 } = { ...manifest(), manifestVersion: 1 };
    const up = upgradeManifest(v1);
    expect(BookManifestSchema.parse(up)).toEqual(manifest());
    expect(upgradeManifest(manifest())).toEqual(manifest());
    expect(upgradeManifest(null)).toBeNull();
  });
});
