// The invariants of the book's skeleton (spec § 5.4: 1, 6, 8 and the format), and their repair on load. The schema
// checks each field; these rules check the book across its fields. A rule that can be repaired is, so that a book
// stored with a hole still opens; what cannot (an odd number of pages) is left to `bookIssues`.
import { canonicalFormat, sameFormat } from './geometry.js';
import { repairSound, soundIssues } from './sound/rules.js';
import type { Book } from './schema/book.js';
import type { PageRef, PageRole } from './schema/page.js';

/** The pages between the covers. */
export const interiorOf = (pages: readonly PageRef[]): PageRef[] => pages.slice(1, -1);

const MIN_PAGES = 2;

/** What is wrong with the skeleton, one sentence each (empty: valid). */
export function bookIssues(book: Book): string[] {
  const issues: string[] = [];
  const { pages } = book;
  if (pages.length < MIN_PAGES) return ['pages: a book has at least its two covers'];
  if (pages[0].role !== 'cover-front') issues.push('pages[0]: not the front cover');
  if (pages[pages.length - 1].role !== 'cover-back') issues.push('pages[last]: not the back cover');
  const interior = interiorOf(pages);
  interior.forEach((p, i) => {
    if (p.role === 'cover-front' || p.role === 'cover-back') issues.push(`pages[${i + 1}]: a cover inside the book`);
    if (p.role === 'filler' && i !== interior.length - 1) issues.push(`pages[${i + 1}]: a filler that is not last`);
  });
  if (interior.length % 2 !== 0) issues.push('pages: an odd number of interior pages');
  if (new Set(pages.map(p => p.id)).size !== pages.length) issues.push('pages: duplicate ids');
  if (!sameFormat(book.format, canonicalFormat(book.format)))
    issues.push('format: not the one its shape and profile give');
  const ids = new Set(pages.map(p => p.id));
  if (!ids.has(book.lastEditedPageId)) issues.push('lastEditedPageId: no such page');
  return [...issues, ...soundIssues(book.sound, ids)];
}

/** The role every page of this list must have: covers at the ends, a filler only if it is the last interior page
 *  (and only one). */
function repairedRoles(pages: readonly PageRef[]): PageRole[] {
  const last = pages.length - 2;
  return pages.map((p, i) => {
    if (i === 0) return 'cover-front';
    if (i === pages.length - 1) return 'cover-back';
    return p.role === 'filler' && i === last ? 'filler' : 'interior';
  });
}

/** The book with what can be repaired repaired; the same object's values otherwise. */
export function repairBook(book: Book): Book {
  const roles = book.pages.length >= MIN_PAGES ? repairedRoles(book.pages) : book.pages.map(p => p.role);
  const pages = book.pages.map((p, i) => (p.role === roles[i] ? p : { ...p, role: roles[i] }));
  const ids = new Set(pages.map(p => p.id));
  const first = interiorOf(pages)[0] ?? pages[0];
  return {
    ...book,
    pages,
    format: canonicalFormat(book.format),
    sound: repairSound(book.sound, ids),
    lastEditedPageId: ids.has(book.lastEditedPageId) || !first ? book.lastEditedPageId : first.id,
  };
}
