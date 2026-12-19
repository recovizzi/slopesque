// What the home lists of a book without opening it: its summary in the device's index (`slp-book:<scope>`), read back
// checked by its schema. The model's state of publication and reminders read it through `CareFields`.
import {
  publishStateOf,
  PUBLISH_STATES,
  ShapeSchema,
  UlidSchema,
  CountSchema,
  IsoSchema,
  NameSchema,
} from '@slopesque/book';
import type { Book } from '@slopesque/book';
import { z } from 'zod';

export const ProjectMetaSchema = z.strictObject({
  id: UlidSchema,
  title: NameSchema,
  author: z.string().min(1).max(120),
  shape: ShapeSchema,
  updatedAt: IsoSchema,
  createdAt: IsoSchema,
  currentPageName: NameSchema,
  pageCount: CountSchema,
  /** What the book weighs. */
  bytes: CountSchema,
  /** The backup reminder's date. */
  backupAt: IsoSchema.nullable(),
  /** The cover, 256 px. */
  thumb: z.instanceof(Blob).nullable(),
  publish: z.strictObject({
    state: z.enum(PUBLISH_STATES),
    bookId: z.uuid().nullable(),
    name: z.string().nullable(),
    url: z.url().nullable(),
    at: IsoSchema.nullable(),
    expiresAt: IsoSchema.nullable(),
    buildHash: z.string().nullable(),
  }),
});
export type ProjectMeta = z.infer<typeof ProjectMetaSchema>;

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
