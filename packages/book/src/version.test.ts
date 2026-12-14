// A version's record (the storage of the web writes it in `versions/<id>/version.json`).
import { describe, expect, it } from 'vitest';
import { VersionRecordSchema } from './schema/version.js';

describe('VersionRecordSchema', () => {
  const record = {
    id: '01JF0000000000000000000000',
    name: 'Avant les couleurs',
    origin: 'manual',
    at: '2026-12-14T10:00:00.000Z',
    pages: { '01JF0000000000000000000001': { hash: 'ab'.repeat(32), in: '01JF0000000000000000000000' } },
  };
  it('reads a version back, and refuses an unknown origin or a missing field', () => {
    expect(VersionRecordSchema.parse(record)).toEqual(record);
    expect(VersionRecordSchema.safeParse({ ...record, origin: 'magic' }).success).toBe(false);
    const { pages: _pages, ...short } = record;
    expect(VersionRecordSchema.safeParse(short).success).toBe(false);
  });
});
