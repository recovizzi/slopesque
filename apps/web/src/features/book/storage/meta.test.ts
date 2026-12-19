// The index's summary of a book: made from the book, valid by its schema, strict, its thumbnail a Blob or nothing.
import { DAY_MS, newUlid, type Book } from '@slopesque/book';
import { squareBook } from '@slopesque/book/fixtures';
import { describe, expect, it } from 'vitest';
import { ProjectMetaSchema, projectMeta } from './meta';

const T0 = Date.parse('2026-12-14T10:00:00.000Z');
const iso = (t: number) => new Date(t).toISOString();
const published = (book: Book, lastAt: number, expiresAt: number): Book => ({
  ...book,
  publish: {
    bookId: '0f8fad5b-d9cb-469f-a165-70867728950e',
    name: 'pipo-le-nuage',
    lastAt: iso(lastAt),
    lastBuildHash: 'abc',
    expiresAt: iso(expiresAt),
  },
});

/** Every direct field of the object, removed one at a time: each must be refused. */
function requiredFields(schema: { safeParse(x: unknown): { success: boolean } }, value: Record<string, unknown>) {
  for (const key of Object.keys(value)) {
    const { [key]: _gone, ...rest } = value;
    expect(schema.safeParse(rest).success, `${key} is required`).toBe(false);
  }
  expect(schema.safeParse({ ...value, extra: 1 }).success, 'strict').toBe(false);
}

describe('projectMeta', () => {
  it('sums up a book for the index, valid by its schema', () => {
    const { book } = squareBook();
    const meta = projectMeta(book, { bytes: 1234.4, thumb: null, now: T0 });
    expect(ProjectMetaSchema.parse(meta)).toEqual(meta);
    expect(meta).toMatchObject({
      id: book.id,
      title: 'Pipo le petit nuage',
      shape: 'square',
      currentPageName: 'Page 1',
      pageCount: 6,
      bytes: 1234,
      backupAt: null,
    });
    expect(meta.publish).toEqual({
      state: 'draft',
      bookId: null,
      name: null,
      url: null,
      at: null,
      expiresAt: null,
      buildHash: null,
    });
  });
  it('carries the online copy, its address when given', () => {
    const b = published(squareBook().book, T0, T0 + 12 * DAY_MS);
    const meta = projectMeta(b, { bytes: 0, thumb: null, now: T0 + 1, url: 'http://127.0.0.1/pipo-le-nuage/' });
    expect(meta.publish).toMatchObject({
      state: 'published',
      name: 'pipo-le-nuage',
      url: 'http://127.0.0.1/pipo-le-nuage/',
    });
  });
});

describe('the project meta schema', () => {
  const meta = {
    id: newUlid(T0),
    title: 'Pipo',
    author: 'moi',
    shape: 'square',
    updatedAt: '2026-12-14T10:00:00Z',
    createdAt: '2026-12-14T10:00:00Z',
    currentPageName: 'Page 3',
    pageCount: 14,
    bytes: 1234,
    backupAt: null,
    thumb: null,
    publish: { state: 'draft', bookId: null, name: null, url: null, at: null, expiresAt: null, buildHash: null },
  };
  it('has a thumbnail that is a Blob or nothing', () => {
    expect(ProjectMetaSchema.safeParse(meta).success).toBe(true);
    expect(ProjectMetaSchema.safeParse({ ...meta, thumb: new Blob(['x']) }).success).toBe(true);
    expect(ProjectMetaSchema.safeParse({ ...meta, thumb: 'x' }).success).toBe(false);
    requiredFields(ProjectMetaSchema, meta);
    requiredFields(ProjectMetaSchema.shape.publish, meta.publish);
  });
  it.each([[{ shape: 'oval' }], [{ pageCount: -1 }], [{ publish: { ...meta.publish, state: 'live' } }]])(
    'refuses %j',
    patch => expect(ProjectMetaSchema.safeParse({ ...meta, ...patch }).success).toBe(false),
  );
});
