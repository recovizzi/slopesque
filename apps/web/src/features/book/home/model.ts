// What the home shows of the books (openspec add-book-app, « Accueil »), pure: the books found by the search (title and
// author, without case or accents) and kept by the filters (format, state of publication) in the order chosen, the
// active filters as chips, a card's words — its format, « il y a 2 h », the badge of its online copy.
import {
  backupDue,
  expiringSoon,
  publishStateOf,
  TRIM_MM,
  type BookShape,
  type ProjectMeta,
  type PublishState,
} from '@slopesque/book';
import type { BadgeTone, IconName } from '../../../design';
import { matchesSearch } from '../../../lib/search';

export type ShapeFilter = 'all' | BookShape;
export type StateFilter = 'all' | PublishState;
export type SortBy = 'edited' | 'title' | 'created';

export interface HomeFilters {
  shape: ShapeFilter;
  state: StateFilter;
  sort: SortBy;
}
export const NO_FILTERS: HomeFilters = { shape: 'all', state: 'all', sort: 'edited' };

/** A format's trim as a CSS aspect ratio (« 203 / 254 »): a cover drawn at its format. */
export const trimRatio = (shape: BookShape): string => `${TRIM_MM[shape].w} / ${TRIM_MM[shape].h}`;

export const SHAPE_NAMES: Record<BookShape, string> = { square: 'Carré', portrait: 'Portrait', landscape: 'Paysage' };
export const SHAPES: readonly BookShape[] = ['square', 'portrait', 'landscape'];
export const STATE_NAMES: Record<PublishState, string> = {
  draft: 'Brouillon',
  published: 'En ligne',
  'published-dirty': 'Modifié depuis',
  expired: 'Expiré',
};
export const SORT_NAMES: Record<SortBy, string> = { edited: 'Modification', title: 'Titre', created: 'Création' };

const cm = (mm: number) => (mm / 10).toLocaleString('fr-FR', { maximumFractionDigits: 1 });
/** « 21,6 × 21,6 cm ». */
export const sizeOf = (shape: BookShape) => `${cm(TRIM_MM[shape].w)} × ${cm(TRIM_MM[shape].h)} cm`;

/** The state of the book's online copy now. */
export const stateOf = (m: ProjectMeta, now: number): PublishState =>
  publishStateOf({ lastAt: m.publish.at, expiresAt: m.publish.expiresAt }, m.updatedAt, now);

const titleOrder = (a: ProjectMeta, b: ProjectMeta) => a.title.localeCompare(b.title, 'fr', { sensitivity: 'base' });
const ORDERS: Record<SortBy, (a: ProjectMeta, b: ProjectMeta) => number> = {
  edited: (a, b) => b.updatedAt.localeCompare(a.updatedAt),
  title: titleOrder,
  created: (a, b) => b.createdAt.localeCompare(a.createdAt),
};

/** The books shown: found by `query`, kept by the filters, in their order. */
export function shownBooks<T extends ProjectMeta>(
  books: readonly T[],
  query: string,
  f: HomeFilters,
  now: number,
): T[] {
  return books
    .filter(
      b =>
        matchesSearch(`${b.title} ${b.author}`, query) &&
        (f.shape === 'all' || b.shape === f.shape) &&
        (f.state === 'all' || stateOf(b, now) === f.state),
    )
    .sort(ORDERS[f.sort]);
}

/** The active filters, each as its chip (the order is no filter). */
export function filterChips(f: HomeFilters): { key: 'shape' | 'state'; label: string }[] {
  const chips: { key: 'shape' | 'state'; label: string }[] = [];
  if (f.shape !== 'all') chips.push({ key: 'shape', label: SHAPE_NAMES[f.shape] });
  if (f.state !== 'all') chips.push({ key: 'state', label: STATE_NAMES[f.state] });
  return chips;
}

const MINUTE = 60_000,
  HOUR = 60 * MINUTE,
  DAY = 24 * HOUR;
const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', timeZone: 'UTC' });

/** « à l’instant », « il y a 5 min », « il y a 2 h », « il y a 3 j », then the date. */
export function editedAgo(iso: string, now: number): string {
  const d = Math.max(0, now - Date.parse(iso));
  if (d < MINUTE) return 'à l’instant';
  if (d < HOUR) return `il y a ${Math.floor(d / MINUTE)} min`;
  if (d < DAY) return `il y a ${Math.floor(d / HOUR)} h`;
  if (d < 30 * DAY) return `il y a ${Math.floor(d / DAY)} j`;
  return `le ${shortDate(iso)}`;
}

/** The badge of the book's online copy (none for a draft). */
export function publishBadge(m: ProjectMeta, now: number): { tone: BadgeTone; icon: IconName; text: string } | null {
  const state = stateOf(m, now),
    end = m.publish.expiresAt;
  if (state === 'draft' || end === null) return null;
  const days = Math.max(0, Math.ceil((Date.parse(end) - now) / DAY));
  if (state === 'expired') return { tone: 'neutral', icon: 'globe', text: `Hors ligne depuis le ${shortDate(end)}` };
  if (expiringSoon(m, now)) return { tone: 'danger', icon: 'clock', text: `Expire dans ${days} j` };
  if (state === 'published-dirty') return { tone: 'wait', icon: 'globe', text: 'En ligne · modifié depuis' };
  return { tone: 'ok', icon: 'globe', text: `En ligne · encore ${days} j` };
}

/** « 12 p. »: the interior pages (the covers aside). */
export const pagesLabel = (m: ProjectMeta) => `${Math.max(0, m.pageCount - 2)} p.`;

/** The book the backup reminder names: the one not backed up for the longest (null: none is due). */
export function remindedBook(books: readonly ProjectMeta[], now: number): ProjectMeta | null {
  const due = books.filter(b => backupDue(b, now));
  due.sort((a, b) => (a.backupAt ?? a.createdAt).localeCompare(b.backupAt ?? b.createdAt));
  return due[0] ?? null;
}
