// The lab's sample books: a title, an author and a seed per shape. Only the lab (`@slopesque/book-reader/lab`) and the
// tests take them: the demo's entry, which the welcome loads, never names a sample book.
import type { BookShape } from '@slopesque/book';
import type { DemoOptions } from './index.js';

export const DEMO_FIXTURES: Readonly<Record<BookShape, Pick<DemoOptions, 'title' | 'author' | 'seed'>>> = {
  square: { title: 'Pipo le petit nuage', author: 'Léa', seed: 3 },
  portrait: { title: 'La forêt des lucioles', author: 'Max', seed: 11 },
  landscape: { title: 'Le voyage de Lou', author: 'Hugo', seed: 23 },
};
