// A version of a book, as the device keeps it (`versions/<id>/version.json`): its name, where it comes from, its date,
// and for each page the fingerprint of its file and the version whose folder holds that file (a page unchanged since
// the version before is never copied again).
import { z } from 'zod';
import { HashSchema, IsoSchema } from './common.js';

export const VERSION_ORIGINS = ['manual', 'export', 'publish', 'restore'] as const;
export type VersionOrigin = (typeof VERSION_ORIGINS)[number];

export const VersionRecordSchema = z.strictObject({
  id: z.string().min(1).max(64),
  /** Given by hand, or empty. */
  name: z.string().max(120),
  origin: z.enum(VERSION_ORIGINS),
  at: IsoSchema,
  pages: z.record(z.string(), z.strictObject({ hash: HashSchema, in: z.string().min(1).max(64) })),
});
export type VersionRecord = z.infer<typeof VersionRecordSchema>;
