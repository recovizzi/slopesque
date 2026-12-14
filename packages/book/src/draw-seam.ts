// Everything the book reads of `@slopesque/draw`, in one place: the page's drawing document (v3: a layer's `pin`, the
// `rich` kind, the `fixed` format) and what the book's rules ask of it. Two encodings meet here, each kept by its
// owner: a rich layer's text is a loose ProseMirror tree for the drawing model (dialect-agnostic), validated here as
// the rich text's « livre » dialect (`bookDoc` of @slopesque/shared: `richTextOf`); a plain text layer's font is the
// drawing's own string (`TextFont`: a key, or `book:<family>`), the book and its texts name a font by the shared
// `FontRef` — draw's `richFontOf` / `textFontOf` go from one to the other. Whether a rich layer's picture is still the
// picture of its text is said by its key (rich-key.ts).
import {
  DocumentSchema,
  emptyDocument,
  FULL_PROFILE,
  makeImage,
  makeText,
  parseDocument,
  plainOfRich,
  referencedBlobs,
  restoreHistory,
  RichDocSchema,
  type Asset,
  type DrawDocument,
  type FormatKey,
  type Layer,
  type RichDoc,
  type RichLayer,
  type RunStyle,
  type TextFont,
} from '@slopesque/draw';
import { bookDoc, type BookDoc } from '@slopesque/shared';
import { z } from 'zod';
import { LayerIdSchema } from './schema/common.js';

export { DocumentSchema as DrawDocumentSchema };
export type { Asset, DrawDocument, Layer, RichLayer, TextFont };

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

/** A rich layer's text as the book's dialect (`BookDoc`), or null when the tree it holds is not one. */
export function richTextOf(layer: RichLayer): BookDoc | null {
  const r = bookDoc.safeParse(layer.doc);
  return r.success ? r.data : null;
}

/** The rich layers of a drawing. */
/** A book's text as the drawing keeps it: the same JSON, read as its loose tree. */
export const asRichDoc = (doc: BookDoc): RichDoc => RichDocSchema.parse(doc);

export const richLayers = (doc: DrawDocument): RichLayer[] =>
  doc.layers.filter((l): l is RichLayer => l.kind === 'rich');

// The geometry and the operations the print check, the covers and « Dupliquer vers un autre format » read and apply:
// a layer's box on the canvas, its matrix, a composition's, and the operations a fix or a reshaping is made of.
export {
  addLayer,
  compMatrix,
  coverBox,
  estimateText,
  FULL_PROFILE,
  layerBounds,
  layerMatrix,
  makeImage,
  makeRich,
  makeText,
  multiplyMatrix,
  reframe,
  resizeRich,
  setLocked,
  setTransform,
  textFontOf,
  type Asset as DrawAsset,
  type CompLayer,
  type ImageLayer,
  type Matrix,
  type Rect as DrawRect,
} from '@slopesque/draw';

/** A text layer for a document the book makes (the spine): its words, font, size (px), colour, centre and rotation. */
export function bookText(
  doc: DrawDocument,
  s: { text: string; font: TextFont; size: number; colour: string; bold: boolean },
  at: { x: number; y: number; rotation: number },
): Layer {
  const layer = makeText(doc, { ...s, weight: s.bold ? 700 : 400, italic: false, align: 'center' }, at);
  return { ...layer, name: 'Tranche', fill: s.colour };
}

/** An image layer covering a document the book makes (an endpaper's picture), its asset recorded. */
export function coverImage(doc: DrawDocument, image: { id: string; asset: Asset }): DrawDocument {
  const { width, height } = doc.canvas;
  const k = Math.max(width / image.asset.w, height / image.asset.h);
  const layer = makeImage(
    doc,
    { asset: image.id, w: image.asset.w, h: image.asset.h },
    { x: width / 2, y: height / 2, scaleX: k, scaleY: k },
  );
  // its own id: the same picture makes the same drawing (the render cache's key)
  const placed = { ...layer, id: `picture-${image.id.slice(0, 12)}` };
  return { ...doc, layers: [...doc.layers, placed], assets: { ...doc.assets, [image.id]: image.asset } };
}

/** What a rich text's plain lines are read with (only their words are kept). */
const ANY_STYLE: RunStyle = { font: 'inter', size: 12, colour: '#000000', bold: false, italic: false };

/** A layer's words: a text's, a rich text's lines (null: no words). */
function wordsOf(layer: Layer): string | null {
  const words =
    layer.kind === 'text'
      ? layer.text
      : layer.kind === 'rich'
        ? plainOfRich(layer.doc, ANY_STYLE)
            .lines.map(l => l.text)
            .join('\n')
        : '';
  const trimmed = words.trim();
  return trimmed ? trimmed : null;
}

/** The words a page shows, for search and screen readers (spec F-183): the text of its text and rich text layers, the
 *  main text (`first`) first, then the others from the top of the page down, left to right on a level; a hidden
 *  layer's (or a hidden composition's) are not shown. One text a line, empty when the page has none. */
export function drawingText(doc: DrawDocument, first: string | null): string {
  const found: { id: string; words: string; x: number; y: number }[] = [];
  const walk = (layers: readonly Layer[], x: number, y: number) => {
    for (const l of layers) {
      if (l.hidden) continue;
      if (l.kind === 'comp') walk(l.layers, x + l.t.x, y + l.t.y);
      const words = wordsOf(l);
      if (words !== null) found.push({ id: l.id, words, x: x + l.t.x, y: y + l.t.y });
    }
  };
  walk(doc.layers, 0, 0);
  found.sort((a, b) => Number(b.id === first) - Number(a.id === first) || a.y - b.y || a.x - b.x);
  return found.map(f => f.words).join('\n');
}
