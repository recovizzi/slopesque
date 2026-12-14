// What the device keeps of a book besides its files: its summary in the index (`ProjectMeta`, what the home lists
// without opening the book), its state of publication at a date, the reminders (a backup due, an online copy about to
// expire), and a copy of a book (« Dupliquer », an imported `.mph`): a new id, never published, never backed up.
import type { Ulid } from './ids.js';
import type { Book } from './schema/book.js';
import type { ProjectMeta, PublishState } from './schema/meta.js';

export const DAY_MS = 86_400_000;
/** A book changed and not backed up outside the extension for this long gets the reminder. */
export const BACKUP_REMINDER_DAYS = 30;
/** An online book this close to its end puts the red dot on the app's bubble. */
export const EXPIRY_WARNING_DAYS = 3;

/** A book's title at most (`NameSchema`). */
const NAME_MAX = 120;

const time = (iso: string | null): number => (iso === null ? Number.NaN : Date.parse(iso));

/** The state of a book's online copy at `now`: none, online, online and changed since, or past its end. */
export function publishStateOf(
  publish: { lastAt: string | null; expiresAt: string | null } | null,
  updatedAt: string,
  now: number,
): PublishState {
  if (!publish || publish.lastAt === null || publish.expiresAt === null) return 'draft';
  if (time(publish.expiresAt) <= now) return 'expired';
  return time(updatedAt) > time(publish.lastAt) ? 'published-dirty' : 'published';
}

/** The name of the page being edited (the cover's when the id is not found). */
const currentPage = (book: Book): string =>
  (book.pages.find(p => p.id === book.lastEditedPageId) ?? book.pages[0]).name;

/** The book's entry in the index. `url`: the address of its online copy, when the server gave the books' domain. */
export function projectMeta(
  book: Book,
  o: { bytes: number; thumb: Blob | null; now: number; url?: string | null },
): ProjectMeta {
  const p = book.publish;
  return {
    id: book.id,
    title: book.title,
    author: book.author,
    shape: book.format.shape,
    updatedAt: book.updatedAt,
    createdAt: book.createdAt,
    currentPageName: currentPage(book),
    pageCount: book.pages.length,
    bytes: Math.max(0, Math.round(o.bytes)),
    backupAt: book.backup.lastAt,
    thumb: o.thumb,
    publish: {
      state: publishStateOf(p, book.updatedAt, o.now),
      bookId: p?.bookId ?? null,
      name: p?.name ?? null,
      url: p ? (o.url ?? null) : null,
      at: p?.lastAt ?? null,
      expiresAt: p?.expiresAt ?? null,
      buildHash: p?.lastBuildHash ?? null,
    },
  };
}

/** Whole days from `from` to `now` (rounded down; 0 for a date to come). */
export const daysSince = (from: string, now: number): number => Math.max(0, Math.floor((now - time(from)) / DAY_MS));

/** Whole days left until `to` (rounded up; 0 once past). */
export const daysUntil = (to: string, now: number): number => Math.max(0, Math.ceil((time(to) - now) / DAY_MS));

/** The date the backup reminder counts from: the last backup, or the creation when there was none. */
const backupBase = (m: Pick<ProjectMeta, 'backupAt' | 'createdAt'>): string => m.backupAt ?? m.createdAt;

/** Changed since its last backup (or never backed up), and that for 30 days or more: the reminder shows. */
export function backupDue(m: Pick<ProjectMeta, 'backupAt' | 'createdAt' | 'updatedAt'>, now: number): boolean {
  const changed = m.backupAt === null || time(m.updatedAt) > time(m.backupAt);
  return changed && daysSince(backupBase(m), now) >= BACKUP_REMINDER_DAYS;
}

/** Days before the reminder shows (0: it shows; null: nothing changed since the last backup). */
export function backupReminderIn(
  m: Pick<ProjectMeta, 'backupAt' | 'createdAt' | 'updatedAt'>,
  now: number,
): number | null {
  if (m.backupAt !== null && time(m.updatedAt) <= time(m.backupAt)) return null;
  return Math.max(0, BACKUP_REMINDER_DAYS - daysSince(backupBase(m), now));
}

/** What the reminders read of a summary (the housekeeping reads the index's records without the schema). */
export interface CareFields {
  backupAt: string | null;
  createdAt: string;
  updatedAt: string;
  publish: Pick<ProjectMeta['publish'], 'at' | 'expiresAt'>;
}

/** Online, and ending within 3 days. */
export function expiringSoon(m: Pick<CareFields, 'publish' | 'updatedAt'>, now: number): boolean {
  const { expiresAt, at } = m.publish;
  if (expiresAt === null || publishStateOf({ lastAt: at, expiresAt }, m.updatedAt, now) === 'expired') return false;
  return time(expiresAt) - now <= EXPIRY_WARNING_DAYS * DAY_MS;
}

/** Whether the book wants its owner's attention (the red dot of the app's bubble). */
export const needsCare = (m: CareFields, now: number): boolean => backupDue(m, now) || expiringSoon(m, now);

/** A copy of the book under a new id: never published, never backed up, created and changed `now`; its pages keep
 *  their ids (an id is the book's own). */
export function copyOfBook(book: Book, o: { id: Ulid; now: Date; title?: string }): Book {
  const now = o.now.toISOString();
  return {
    ...book,
    id: o.id,
    title: o.title ?? book.title,
    publish: null,
    backup: { lastAt: null },
    createdAt: now,
    updatedAt: now,
  };
}

/** « Pipo (copie) », « Pipo (copie 2) »…: the first that no title of `taken` has. */
export function copyTitle(title: string, taken: readonly string[]): string {
  const names = new Set(taken);
  const base = title.replace(/ \(copie(?: \d+)?\)$/u, '');
  for (let n = 1; ; n++) {
    const suffix = ` (copie${n === 1 ? '' : ` ${n}`})`;
    const candidate = `${base.slice(0, NAME_MAX - suffix.length)}${suffix}`;
    if (!names.has(candidate)) return candidate;
  }
}
