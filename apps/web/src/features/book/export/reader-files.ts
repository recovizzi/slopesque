// The reader a downloaded book carries (D-07, F-141): `@slopesque/book-reader`'s classic script and style sheet as
// built by its package, as text, and its fingerprint (`reader.json`); the text loaded at the first download, a chunk
// of its own. The book is only assembled around them (`bookPage`): nothing is built in the panel.
import INFO from '@slopesque/book-reader/dist/reader.json';

/** What the reader's script weighs (its style sheet is small): part of the single file and of the site archive. */
export const READER_BYTES = INFO.sizes.reader;

export interface ReaderFiles {
  code: string;
  css: string;
  /** The reader's fingerprint: part of the build hash (T-174), the name of its files in an archive. */
  hash: string;
}

let loading: Promise<ReaderFiles> | null = null;

/** The reader's files (loaded once). */
export function readerFiles(): Promise<ReaderFiles> {
  return (loading ??= Promise.all([
    import('@slopesque/book-reader/dist/reader.iife.js?raw'),
    import('@slopesque/book-reader/dist/reader.css?raw'),
  ]).then(([code, css]) => ({ code: code.default, css: css.default, hash: INFO.hash })));
}
