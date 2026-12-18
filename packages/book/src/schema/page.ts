// A page: its own file (`pages/<id>.json`). A cover is a page too, with a bigger surface (geometry.ts). The drawing is
// the Dessin's document, in pixels at 300 dpi.
import { z } from 'zod';
import { DrawDocumentSchema, KeptStepSchema } from '../draw-seam.js';
import { UlidSchema } from '../ids.js';
import { CheckedSchema, CountSchema, HashSchema, IsoSchema, LayerIdSchema, NameSchema } from './common.js';

export const PAGE_ROLES = ['cover-front', 'cover-back', 'interior', 'filler'] as const;
export const RoleSchema = z.enum(PAGE_ROLES);
export type PageRole = z.infer<typeof RoleSchema>;

export const PAGE_VERSION = 1;

/** The last undo steps of the page, newest first, as the drawing model keeps them. */
export const KeptHistorySchema = z.strictObject({ steps: z.array(KeptStepSchema) });
export type KeptHistory = z.infer<typeof KeptHistorySchema>;

export const PageSchema = z.strictObject({
  schemaVersion: z.literal(PAGE_VERSION),
  id: UlidSchema,
  name: NameSchema,
  /** `filler`: the blank page added so the interior has an even number of pages. */
  role: RoleSchema,
  draw: DrawDocumentSchema,
  /** The text model's main zone: a `rich` layer of the drawing. */
  mainText: LayerIdSchema.nullable(),
  /** The layers the safety zone applies to. */
  important: z.array(LayerIdSchema),
  /** The keys of its print alerts marked « Contrôlé » (print-check/keys.ts). */
  checked: CheckedSchema,
  history: KeptHistorySchema.nullable(),
  updatedAt: IsoSchema,
  /** The fingerprint of the content: the render cache's key. */
  contentHash: HashSchema,
});
export type Page = z.infer<typeof PageSchema>;

/** What the book's skeleton keeps of a page: enough for the page list, without loading the page. */
export const PageRefSchema = z.strictObject({
  id: UlidSchema,
  name: NameSchema,
  role: RoleSchema,
  thumbHash: HashSchema,
  updatedAt: IsoSchema,
  /** The dots of the page list: print check alerts, by gravity. */
  printAlerts: z.strictObject({ warn: CountSchema, danger: CountSchema }),
  /** « À vérifier »: the page was made again for another format (« Dupliquer vers un autre format »), not yet looked
   *  at. */
  review: z.boolean(),
});
export type PageRef = z.infer<typeof PageRefSchema>;
