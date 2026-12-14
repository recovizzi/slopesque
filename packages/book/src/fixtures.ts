// Small valid books for the tests of every layer (and the end-to-end tests): one per shape, four interior pages,
// ids and dates fixed so that two runs give the same books. `@slopesque/book/fixtures`.
import { createBook, type BookWithPages } from './create.js';
import { SHAPES, type BookShape } from './schema/format.js';
import { newUlid, type Ulid } from './ids.js';

const NOW = new Date('2026-12-14T10:00:00.000Z');

/** Ids that never repeat across the fixtures: the book's rank, then a counter, in the random part. */
function counter(book: number): () => Ulid {
  let n = 0;
  return () => {
    n += 1;
    return newUlid(NOW.getTime(), () =>
      Uint8Array.from({ length: 16 }, (_, i) => (i === 14 ? book : i === 15 ? n : 0)),
    );
  };
}

const TITLES: Readonly<Record<BookShape, string>> = {
  square: 'Pipo le petit nuage',
  portrait: 'La forêt qui chante',
  landscape: 'Le grand voyage',
};

/** A book of this shape. */
export const fixtureBook = (shape: BookShape): BookWithPages =>
  createBook({
    title: TITLES[shape],
    author: 'gente personne',
    shape,
    interiorPages: 4,
    now: NOW,
    newId: counter(SHAPES.indexOf(shape) + 1),
  });

export const squareBook = (): BookWithPages => fixtureBook('square');
export const portraitBook = (): BookWithPages => fixtureBook('portrait');
export const landscapeBook = (): BookWithPages => fixtureBook('landscape');
