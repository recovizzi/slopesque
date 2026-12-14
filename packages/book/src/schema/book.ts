// The book's skeleton (`book.json`): everything but the pages' content, so the page list, the sound timeline and
// the properties open without reading a page.
import { z } from 'zod';
import { FONT_KEYS } from '@slopesque/draw';
import { UlidSchema } from '../ids.js';
import { PublishNameSchema } from '../publish-name.js';
import { SlugSchema } from '../slug.js';
import {
  AssetIdSchema,
  HashSchema,
  HexColourSchema,
  IsoSchema,
  LanguageSchema,
  NameSchema,
  PositiveSchema,
} from './common.js';
import { CoverGeometrySchema, FormatSchema } from './format.js';
import { PageRefSchema } from './page.js';
import { PresentationSchema } from './presentation.js';
import { RenderOverridesSchema } from './preset.js';
import { SoundPlanSchema } from './sound.js';

export const BOOK_VERSION = 1;

export const FontRefSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('builtin'), key: z.enum(FONT_KEYS) }),
  z.strictObject({ kind: z.literal('book'), family: NameSchema }),
]);
export type FontRef = z.infer<typeof FontRefSchema>;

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
  cover: CoverGeometrySchema,
  defaults: z.strictObject({
    fontFamily: FontRefSchema,
    textColor: HexColourSchema,
    fontSizePt: PositiveSchema,
    /** The size under which the print check warns. */
    minFontSizePt: PositiveSchema,
  }),
  /** The cover, the interior pages (an even number), the back cover. */
  pages: z.array(PageRefSchema),
  endpapers: EndpapersSchema,
  spine: SpineSchema,
  sound: SoundPlanSchema,
  customFonts: z.array(CustomFontSchema),
  presentation: PresentationSchema,
  publish: PublishedSchema.nullable(),
  backup: z.strictObject({ lastAt: IsoSchema.nullable() }),
  renderOverrides: RenderOverridesSchema.nullable(),
  createdAt: IsoSchema,
  updatedAt: IsoSchema,
  lastEditedPageId: UlidSchema,
});
export type Book = z.infer<typeof BookSchema>;
