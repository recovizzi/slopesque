// What the dialects of the Texte riche document (rich-doc.ts, rich-doc-book.ts) write the same way: the blocks that
// hold blocks (a quote, the bulleted and numbered lists), and the walk of a document's nodes.
import { z } from 'zod';

/** The schemas of the blocks that hold blocks, for a dialect's block and list item schemas (`max`: its nodes' bound). */
export const nestingBlocks = <B extends z.ZodType, I extends z.ZodType>(block: B, listItem: I, max: number) =>
  [
    z.strictObject({ type: z.literal('blockquote'), content: z.array(block).max(max).min(1) }),
    z.strictObject({ type: z.literal('bulletList'), content: z.array(listItem).max(max).min(1) }),
    z.strictObject({
      type: z.literal('orderedList'),
      attrs: z.strictObject({ start: z.number().int().min(1).max(9999) }),
      content: z.array(listItem).max(max).min(1),
    }),
  ] as const;

/** Every node of a document, depth first, with its depth (1: a block of the document). */
export function* walk<N extends object>(xs: readonly N[], depth = 1): Generator<[N, number]> {
  for (const x of xs) {
    yield [x, depth];
    if ('content' in x && Array.isArray(x.content)) yield* walk(x.content as N[], depth + 1);
  }
}
