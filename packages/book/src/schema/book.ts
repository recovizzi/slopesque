// The book's skeleton (`book.json`): everything but the pages' content, so the page list, the sound timeline and
// the properties open without reading a page.
import { z } from 'zod';
import { fontRef, type FontRef } from '@slopesque/shared';
import { UlidSchema } from '../ids.js';
import { PublishNameSchema } from '../publish-name.js';
import { SlugSchema } from '../slug.js';
import {
  AssetIdSchema,
  CheckedSchema,
  HashSchema,
  HexColourSchema,
  IsoSchema,
  LanguageSchema,
  NameSchema,
  PositiveSchema,
} from './common.js';
import { BindingSchema, CoverGeometrySchema, FormatSchema } from './format.js';
import { PageRefSchema } from './page.js';
import { PresentationSchema } from './presentation.js';
import { RenderOverridesSchema } from './preset.js';
import { SoundPlanSchema } from './sound.js';

/** 2: the binding (`binding`; a book of version 1 is hard bound: `load.ts`). */
export const BOOK_VERSION = 2;

/** A font of the book: the rich text's own reference (`fontRef` of @slopesque/shared), one type for the book, its
 *  texts and the reader. */
export { fontRef as FontRefSchema, type FontRef };

export const EndpapersSchema = z.discriminatedUnion('mode', [
  z.strictObject({ mode: z.literal('auto') }),
  z.strictObject({ mode: z.literal('color'), color: HexColourSchema }),
  z.strictObject({ mode: z.literal('image'), assetId: AssetIdSchema }),
]);
export type Endpapers = z.infer<typeof EndpapersSchema>;

export const SpineSchema = z.discriminatedUnion('mode', [
  z.strictObject({ mode: z.literal('auto') }),
  z.strictObject({ mode: z.literal('custom'), text: z.string().max(120), color: HexColourSchema.nullable() }),
]);
export type Spine = z.infer<typeof SpineSchema>;

export const CustomFontSchema = z.strictObject({
  family: NameSchema,
  assetId: AssetIdSchema,
  weight: z.number().int().min(1).max(1000),
  style: z.enum(['normal', 'italic']),
});

/** The book's online copy: its internal id (the server's), the name of its address, and its dates. */
export const PublishedSchema = z.strictObject({
  bookId: z.uuid(),
  name: PublishNameSchema,
  lastAt: IsoSchema,
  lastBuildHash: HashSchema,
  expiresAt: IsoSchema,
});

export const BookSchema = z.strictObject({
  schemaVersion: z.literal(BOOK_VERSION),
  id: UlidSchema,
  title: NameSchema,
  author: z.string().min(1).max(120),
  /** The base of the downloaded files' names only. */
  slug: SlugSchema,
  language: LanguageSchema,
  format: FormatSchema,
  binding: BindingSchema,
  /** The board's geometry: a hard cover's (a soft book keeps it, unused). */
  cover: CoverGeometrySchema,
  defaults: z.strictObject({
    fontFamily: fontRef,
    textColor: HexColourSchema,
    fontSizePt: PositiveSchema,
    /** The size under which the print check warns. */
    minFontSizePt: PositiveSchema,
  }),
  /** The cover, the interior pages (an even number), the back cover. */
  pages: z.array(PageRefSchema),
  endpapers: EndpapersSchema,
  /** The spine of a hard or a perfect bound book (a stapled book keeps it, unused). */
  spine: SpineSchema,
  sound: SoundPlanSchema,
  customFonts: z.array(CustomFontSchema),
  presentation: PresentationSchema,
  publish: PublishedSchema.nullable(),
  backup: z.strictObject({ lastAt: IsoSchema.nullable() }),
  renderOverrides: RenderOverridesSchema.nullable(),
  /** The keys of its own print lines marked « Contrôlé » (print-check/keys.ts). */
  checked: CheckedSchema,
  createdAt: IsoSchema,
  updatedAt: IsoSchema,
  lastEditedPageId: UlidSchema,
});
export type Book = z.infer<typeof BookSchema>;
