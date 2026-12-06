// A document's picture for the image viewer (openspec: add-richtext-app; add-proposals-app): the n-th media as the
// reader counts them (a table's cells included), its large version, a provider's GIF by its link; a sticker or a
// picture gone is none; a message's document by its part `doc:n`.
import type { DocMediaAttrs, MessageView, RichDoc } from '@slopesque/shared';
import { expect, test } from 'vitest';
import { docMediaPicture, docPicture } from './viewer-picture';

const A = '6f1e3c1a-1111-4222-8333-944455556666',
  B = '6f1e3c1a-2222-4222-8333-944455556666';
const attrs = (o: Partial<DocMediaAttrs>): DocMediaAttrs => ({
  kind: 'image',
  ref: null,
  gif: null,
  size: 'm',
  align: 'center',
  caption: null,
  ...o,
});
const gif = {
  id: 'g',
  provider: 'GIPHY',
  url: 'https://g/x.webp',
  w: 200,
  h: 100,
  title: 'x',
  original: 'https://g/x.gif',
};
const doc: RichDoc = {
  v: 1,
  title: 'T',
  content: [
    {
      type: 'table',
      content: [
        {
          type: 'tableRow',
          content: [
            {
              type: 'tableCell',
              attrs: { colspan: 1, rowspan: 1, align: null, valign: null },
              content: [{ type: 'media', attrs: attrs({ ref: A }) }],
            },
          ],
        },
      ],
    },
    { type: 'media', attrs: attrs({ kind: 'gif', gif }) },
    { type: 'media', attrs: attrs({ kind: 'sticker', ref: B }) },
    { type: 'media', attrs: attrs({ ref: B }) },
  ],
};
const pictures = {
  [A]: { src: 'http://s/media/a', full: 'http://s/media/a/full', w: 800, h: 600, animated: false },
  [B]: null,
};

test('the n-th media, a table’s cells counted first as the reader counts them', () => {
  expect(docMediaPicture(doc, pictures, 0)).toEqual({
    src: 'http://s/media/a',
    large: 'http://s/media/a/full',
    size: { w: 800, h: 600 },
    provider: false,
    original: null,
    animated: false,
    frames: 1,
  });
  expect(docMediaPicture(doc, pictures, 1)).toMatchObject({ large: gif.url, provider: true, original: gif.original });
});

test('a sticker, a picture gone, a rank past the end: none', () => {
  expect(docMediaPicture(doc, pictures, 2)).toBeNull();
  expect(docMediaPicture(doc, pictures, 3)).toBeNull();
  expect(docMediaPicture(doc, pictures, 4)).toBeNull();
});

test('a message’s document; any other message has none', () => {
  const m = { id: 1, kind: 'doc', data: { doc, pictures } } as Partial<MessageView> as MessageView;
  expect(docPicture(m, 0)?.large).toBe('http://s/media/a/full');
  expect(docPicture({ ...m, kind: 'media' } as MessageView, 0)).toBeNull();
});
