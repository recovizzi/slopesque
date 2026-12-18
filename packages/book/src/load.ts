// Reading a stored book or page: the schema, then the repair of what can be, then the invariants; never throws.
import { readDrawing } from './draw-seam.js';
import { bookIssues, repairBook } from './book-rules.js';
import { pageIssues, repairPage } from './page/rules.js';
import { BOOK_VERSION, BookSchema, type Book } from './schema/book.js';
import { HARDCOVER } from './schema/format.js';
import { PageSchema, type Page } from './schema/page.js';

export type Loaded<T> = { ok: true; value: T; repaired: boolean } | { ok: false; issues: string[] };

const describe = (issues: readonly { path: readonly PropertyKey[]; message: string }[]): string[] =>
  issues.map(i => `${i.path.map(String).join('.') || '(root)'}: ${i.message}`);

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

const isRecord = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);

/** A skeleton kept before its pages' references had their « à vérifier » flag: each such reference unflagged. */
function withReviewFlags(json: unknown): unknown {
  if (!isRecord(json) || !Array.isArray(json.pages)) return json;
  if (!json.pages.some(p => isRecord(p) && !('review' in p))) return json;
  return { ...json, pages: json.pages.map(p => (isRecord(p) && !('review' in p) ? { ...p, review: false } : p)) };
}

/** A skeleton kept before its presentation had the link's description: an empty one (the default words). */
function withDescription(json: unknown): unknown {
  if (!isRecord(json) || !isRecord(json.presentation) || 'description' in json.presentation) return json;
  return { ...json, presentation: { ...json.presentation, description: '' } };
}

/** A book or a page kept before the print alerts could be marked « Contrôlé »: none marked. */
function withChecked(json: unknown): unknown {
  return isRecord(json) && !('checked' in json) ? { ...json, checked: [] } : json;
}

/** A skeleton kept before the page turn could play a sound of the book: the reader's own rustle. */
function withTurnSound(json: unknown): unknown {
  if (!isRecord(json) || !isRecord(json.sound) || 'pageTurnSoundId' in json.sound) return json;
  return { ...json, sound: { ...json.sound, pageTurnSoundId: null } };
}

/** A skeleton of version 1, before the binding: hard bound, as every book was. */
function upgraded(json: unknown): unknown {
  if (!isRecord(json) || json.schemaVersion !== 1) return json;
  return { ...json, schemaVersion: BOOK_VERSION, binding: HARDCOVER };
}

/** A stored `book.json` (of this version or an older one, upgraded): validated, repaired where it can be, checked. */
export function loadBook(json: unknown): Loaded<Book> {
  const parsed = BookSchema.safeParse(withTurnSound(withChecked(withDescription(withReviewFlags(upgraded(json))))));
  if (!parsed.success) return { ok: false, issues: describe(parsed.error.issues) };
  const value = repairBook(parsed.data);
  const issues = bookIssues(value);
  return issues.length ? { ok: false, issues } : { ok: true, value, repaired: !same(value, parsed.data) };
}

/** A stored `pages/<id>.json` of this book: its drawing read by the drawing model first (migrated, repaired), then
 *  the page validated, repaired, checked. */
export function loadPage(json: unknown, book: Book): Loaded<Page> {
  const kept = withChecked(json);
  const stored = isRecord(kept) && 'draw' in kept ? { ...kept, draw: readDrawing(kept.draw) } : null;
  if (stored && !stored.draw.ok) return { ok: false, issues: stored.draw.issues.map(i => `draw.${i}`) };
  const parsed = PageSchema.safeParse(stored && stored.draw.ok ? { ...stored, draw: stored.draw.doc } : kept);
  if (!parsed.success) return { ok: false, issues: describe(parsed.error.issues) };
  const value = repairPage(parsed.data);
  const issues = pageIssues(value, book);
  return issues.length ? { ok: false, issues } : { ok: true, value, repaired: !same(value, parsed.data) };
}

/** Invariant 3: the pages of the skeleton against the files of the project. `missing`: a page with no file (the book
 *  cannot open); `orphans`: a file with no page (moved aside, to `pages/.orphans/`). */
export function reconcilePages(book: Book, fileIds: Iterable<string>): { missing: string[]; orphans: string[] } {
  const files = new Set(fileIds);
  const refs = new Set(book.pages.map(p => p.id));
  return { missing: [...refs].filter(id => !files.has(id)), orphans: [...files].filter(id => !refs.has(id)) };
}
