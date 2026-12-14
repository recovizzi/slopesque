// Everything the book reads of `@slopesque/draw`, in one place: the page's drawing document and what the book's
// rules ask of it. The drawing document is to carry the book's fields (a layer's `pin`, the `rich` kind, the `fixed`
// format): this file is the only one that changes with them, and a field the document does not have reads as absent.
import {
  DocumentSchema,
  emptyDocument,
  FULL_PROFILE,
  parseDocument,
  referencedBlobs,
  restoreHistory,
  type DrawDocument,
  type FormatKey,
  type Layer,
} from '@slopesque/draw';
import { z } from 'zod';
import { LayerIdSchema } from './schema/common.js';

export { DocumentSchema as DrawDocumentSchema };
export type { DrawDocument, Layer };

/** The format a page's drawing has: its size is given by the book, not chosen. */
export const PAGE_FORMAT: FormatKey = 'free';

/** A blank page drawing of this size (pixels), the background colour `#RRGGBBAA` (null: none). */
export function blankDrawing(size: { w: number; h: number }, background: string | null): DrawDocument {
  const doc = emptyDocument({ format: PAGE_FORMAT, background: null, animated: false }, FULL_PROFILE);
  return { ...doc, canvas: { format: PAGE_FORMAT, width: size.w, height: size.h, background } };
}

/** A layer's kind, as a plain string: the kinds the document has not got yet are still asked about. */
export const kindOf = (layer: Layer): string => layer.kind;

/** The layers that are pinned to the bottom (the page's background picture). */
export const pinnedBottom = (layer: Layer): boolean => 'pin' in layer && layer.pin === 'bottom';

/** A layer that moves in time: a frames layer, a composition, or one with an evolution. */
export const isAnimated = (layer: Layer): boolean =>
  layer.kind === 'frames' || layer.kind === 'comp' || layer.motion !== null;

/** An evolving drawing: a timeline, or a layer that moves. */
export const hasAnimation = (doc: DrawDocument): boolean => doc.timeline !== null || doc.layers.some(isAnimated);

/** A kept undo step as a page stores it: the drawing model reads it back and ignores what it cannot. */
export const KeptStepSchema = z.strictObject({
  key: z.string().min(1),
  v: z.literal(2),
  level: z.array(LayerIdSchema),
  delta: z.looseObject({ k: z.string() }),
});

/** A stored drawing read by the model: migrated to the current version, repaired, validated; never throws. */
export function readDrawing(json: unknown): { ok: true; doc: DrawDocument } | { ok: false; issues: string[] } {
  const r = parseDocument(json);
  return r.ok ? { ok: true, doc: r.doc } : { ok: false, issues: r.issues };
}

/** The blobs a page's drawing needs: those of its document and those its kept undo steps bring back. */
export function drawingBlobs(doc: DrawDocument, steps: readonly unknown[]): Set<string> {
  const ids = new Set(referencedBlobs(doc));
  for (const s of restoreHistory(doc, steps)) for (const id of referencedBlobs(s.doc)) ids.add(id);
  return ids;
}
