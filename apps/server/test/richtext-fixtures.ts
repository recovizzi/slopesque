// The documents the Texte riche tests send (openspec: add-richtext-app): their blocks and inline runs, and how a
// message's data is read back.
import type { DocInline, DocMessageData, DocRootBlock, MessageView, RichDoc } from '@slopesque/shared';

/** An address of its own for each account (new accounts and the unread badge are counted per address). */
export const net10 = () => `10.${[0, 0, 0].map(() => Math.floor(Math.random() * 250)).join('.')}`;

export const t = (text: string): DocInline => ({ type: 'text', text, marks: [] });
export const bold = (text: string): DocInline => ({ type: 'text', text, marks: [{ type: 'bold' }] });
export const at = (id: string, label: string): DocInline => ({ type: 'mention', attrs: { id, label } });
export const p = (...content: DocInline[]): DocRootBlock => ({ type: 'paragraph', content });
export const media = (kind: 'image' | 'sticker' | 'gif', ref: string | null): DocRootBlock => ({
  type: 'media',
  attrs: {
    kind,
    ref,
    gif:
      kind === 'gif'
        ? {
            id: 'g1',
            provider: 'giphy',
            url: 'https://media.giphy.com/media/abc/giphy.gif',
            w: 200,
            h: 100,
            title: 'x',
            original: null,
          }
        : null,
    size: 'm',
    align: 'left',
    caption: null,
  },
});
export const doc = (title: string, ...content: DocRootBlock[]): RichDoc => ({ v: 1, title, content });
export const dataOf = (m: MessageView) => (m.data as DocMessageData | null)!;
