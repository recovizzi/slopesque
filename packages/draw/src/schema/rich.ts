// The text a rich layer holds (spec draw-app « Calque texte riche dans le document »): a document of the rich text's
// « livre » dialect (`BookDoc`, its full schema the rich text's, in @slopesque/shared), kept as its host wrote it. The
// drawing model shows the layer by its picture and knows nothing of rich text (decision D-13): it checks the shape of
// a ProseMirror tree — nodes with a type, their attributes, content, text and marks, bounded — and reads only what its
// operations need (ops/rich.ts: the paragraphs and their style, the blobs a picture names). The dialect's own rules
// (which nodes, marks and attributes) are its host's, checked where the document is written.
import { z } from 'zod';

/** A node's attributes and a mark's: JSON values by name. */
const AttrsSchema = z.record(z.string().max(64), z.json());

/** The most nodes a rich layer's text holds (the chat's document limit). */
export const RICH_NODES = 5_000;

export const RichMarkSchema = z.looseObject({ type: z.string().min(1).max(64), attrs: AttrsSchema.optional() });

/** A node of the tree: a block (paragraph, heading, list…), or an inline (text, line break, picture). */
export interface RichNode {
  type: string;
  attrs?: Record<string, z.core.util.JSONType>;
  content?: RichNode[];
  text?: string;
  marks?: z.infer<typeof RichMarkSchema>[];
  [k: string]: unknown;
}

export const RichNodeSchema: z.ZodType<RichNode> = z.lazy(() =>
  z.looseObject({
    type: z.string().min(1).max(64),
    attrs: AttrsSchema.optional(),
    content: z.array(RichNodeSchema).max(RICH_NODES).optional(),
    text: z.string().max(100_000).optional(),
    marks: z.array(RichMarkSchema).max(16).optional(),
  }),
);

/** The document: its version and its blocks (any other field of the dialect kept as it is). */
export const RichDocSchema = z.looseObject({
  v: z.number().int().positive(),
  content: z.array(RichNodeSchema).max(RICH_NODES),
});

/** How the text sits in its box. */
export const VALIGNS = ['top', 'center', 'bottom'] as const;
