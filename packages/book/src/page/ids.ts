// The page's contract with the reader (T-170): the id of the element the reader opens the book in, the id of the
// inline manifest and the name of the meta that gives the manifest's address. Written by `bookPage`, read by the
// standalone reader (@slopesque/book-reader, by `@slopesque/book/page-ids`: no zod in the reader).
export const BOOK_PAGE_IDS = { root: 'mph-book', manifest: 'mph-manifest' } as const;
