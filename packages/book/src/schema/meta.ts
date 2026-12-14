// What the home screen reads without opening a book (the `slp-book:<scope>` index), and the application's settings.
import { z } from 'zod';
import { UlidSchema } from '../ids.js';
import { CountSchema, IsoSchema, NameSchema } from './common.js';
import { ShapeSchema } from './format.js';

export const PUBLISH_STATES = ['draft', 'published', 'published-dirty', 'expired'] as const;
export type PublishState = (typeof PUBLISH_STATES)[number];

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

export const SETTINGS_VERSION = 1;
export const DEFAULT_AUTHOR = 'gente personne';

export const BookSettingsSchema = z.strictObject({
  schemaVersion: z.literal(SETTINGS_VERSION),
  author: z.strictObject({ name: z.string().min(1).max(120) }),
  /** The welcome animation. */
  splash: z.boolean(),
  autoBackup: z.boolean(),
});
export type BookSettings = z.infer<typeof BookSettingsSchema>;

export const DEFAULT_SETTINGS: BookSettings = {
  schemaVersion: SETTINGS_VERSION,
  author: { name: DEFAULT_AUTHOR },
  splash: true,
  autoBackup: false,
};
