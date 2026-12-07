// A document's mentions as the server keeps them (openspec: add-richtext-app, design decision 4): each member's mention
// written with his current name, each group's with its word; a mention of someone who is not a member of the room
// refuses the document. Pure.
import type { RichDoc } from '@slopesque/shared';
import { isSpecialMention, mapDocInlines } from '@slopesque/shared/syntax';

export class Stranger extends Error {}

/** `doc` with every mention's label set (`names`: member id → current name); throws Stranger for a non-member. */
export function relabel(doc: RichDoc, names: ReadonlyMap<string, string>): RichDoc {
  return mapDocInlines(doc, xs =>
    xs.map(x => {
      if (x.type !== 'mention') return x;
      const id = x.attrs.id,
        label = isSpecialMention(id) ? id : names.get(id);
      if (label === undefined) throw new Stranger(id);
      return { type: 'mention', attrs: { id, label } };
    }),
  );
}
