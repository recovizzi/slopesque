// Everything the book reads of `@slopesque/draw`, in one place: the page's drawing document (v3: a layer's `pin`, the
// `rich` kind, the `fixed` format) and what the book's rules ask of it. Whether a rich layer's picture is still the
// picture of its text (`pictureKey`) is its host's to say (the key is made by the web), not checked here.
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

/** The format a page's drawing has (« Fixe »): its size is given by the book, never chosen nor capped. */
export const PAGE_FORMAT: FormatKey = 'fixed';

/** A blank page drawing of this size (pixels), the background colour `#RRGGBBAA` (null: none). */
export function blankDrawing(size: { w: number; h: number }, background: string | null): DrawDocument {
  const given = { width: size.w, height: size.h };
  const doc = emptyDocument({ format: PAGE_FORMAT, background: null, animated: false, size: given }, FULL_PROFILE);
  return { ...doc, canvas: { ...doc.canvas, background } };
}

/** A layer's kind. */
export const kindOf = (layer: Layer): Layer['kind'] => layer.kind;

/** The layers that are pinned to the bottom (the page's background picture). */
export const pinnedBottom = (layer: Layer): boolean => layer.pin === 'bottom';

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
