// The documents the Texte riche tests send (openspec: add-richtext-app): their blocks and inline runs, and how a
// message's data is read back.
import type {
  DocBlock,
  DocCellBlock,
  DocInline,
  DocMedia,
  DocMessageData,
  DocRootBlock,
  DocTableCell,
  MessageView,
  RichDoc,
} from '@slopesque/shared';

/** An address of its own for each account (new accounts and the unread badge are counted per address). */
export const net10 = () => `10.${[0, 0, 0].map(() => Math.floor(Math.random() * 250)).join('.')}`;

export const t = (text: string): DocInline => ({ type: 'text', text, marks: [] });
export const bold = (text: string): DocInline => ({ type: 'text', text, marks: [{ type: 'bold' }] });
export const at = (id: string, label: string): DocInline => ({ type: 'mention', attrs: { id, label } });
/** A paragraph of the document (left: no alignment). */
export const p = (...content: DocInline[]): DocBlock => ({ type: 'paragraph', attrs: { align: null }, content });
/** A cell's line (no alignment of its own: the cell's). */
export const line = (...content: DocInline[]): DocCellBlock => ({ type: 'paragraph', content });
export const media = (kind: 'image' | 'sticker' | 'gif', ref: string | null): DocMedia => ({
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

/** A table cell: its lines (or a media alone), over `colspan` × `rowspan`. */
export const td = (
  content: DocCellBlock[],
  colspan = 1,
  rowspan = 1,
  header = false,
  align: Pick<DocTableCell['attrs'], 'align' | 'valign'> = { align: null, valign: null },
): DocTableCell => ({
  type: header ? 'tableHeader' : 'tableCell',
  attrs: { colspan, rowspan, ...align },
  content,
});
export const table = (...rows: DocTableCell[][]): DocRootBlock => ({
  type: 'table',
  content: rows.map(content => ({ type: 'tableRow' as const, content })),
});
