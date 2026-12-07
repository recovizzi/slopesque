// Texte riche alignments (openspec: add-richtext-app, « Format du document validé par le serveur », decision 12),
// against the built server (dist/): a centred paragraph, a heading on the right, a cell on the right and a merged cell
// in the middle kept and shown as sent; an unknown alignment refused; a document kept before the alignments (none
// written) shown left and top.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { MessageView, RoomState } from '@slopesque/shared';
import { ask, dbUp, startServer, type Server } from './support/server.js';
import { post, refused } from './support/richtext.js';
import { dataOf, doc, line, t, table, td } from './support/richtext-fixtures.js';

describe.skipIf(!dbUp)('Texte riche alignments', () => {
  let srv: Server;
  beforeAll(async () => {
    srv = await startServer();
  });
  afterAll(() => srv?.stop());

  it('keeps the alignments sent, refuses an unknown one, reads a kept document without them as left and top', async () => {
    const key = await srv.room();
    const a = await srv.player({ name: 'Léa', join: key }),
      b = await srv.player({ name: 'Hugo', join: key });
    const sent = doc(
      'Scores',
      { type: 'paragraph', attrs: { align: 'center' }, content: [t('Bienvenue')] },
      { type: 'heading', attrs: { level: 1, align: 'right' }, content: [t('Manche 1')] },
      table(
        [
          td([line(t('Léa'))], 1, 2, false, { align: null, valign: 'middle' }),
          td([line(t('12'))], 1, 1, false, { align: 'right', valign: null }),
        ],
        [td([line(t('9'))])],
      ),
    );
    const m = await post(a, b, sent);
    expect(dataOf(m).doc.content).toEqual(sent.content);

    const para = { type: 'paragraph', attrs: { align: 'justify' }, content: [] };
    expect(await refused(a, { v: 1, title: '', content: [para] })).toBeTruthy();
    const cell = { type: 'tableCell', attrs: { colspan: 1, rowspan: 1, align: null, valign: 'baseline' }, content: [] };
    const bad = { type: 'table', content: [{ type: 'tableRow', content: [{ ...cell, content: [line(t('x'))] }] }] };
    expect(await refused(a, { v: 1, title: '', content: [bad] })).toBeTruthy();

    // kept before the alignments: no `attrs` on its paragraph, no `align` on its heading, no `valign` on its cell
    const old = {
      v: 1,
      title: '',
      content: [
        { type: 'paragraph', content: [{ type: 'text', text: 'Avant', marks: [] }] },
        { type: 'heading', attrs: { level: 2 }, content: [] },
        {
          type: 'table',
          content: [
            {
              type: 'tableRow',
              content: [{ type: 'tableCell', attrs: { colspan: 1, rowspan: 1, align: null }, content: [line(t('x'))] }],
            },
          ],
        },
      ],
    };
    await srv.db`update messages set data = jsonb_set(data, '{doc}', ${srv.db.json(old)}) where id = ${m.id}`;
    const j = await ask<RoomState>(b.s, 'room:join', { key, after: null });
    if (!j.ok) throw new Error(j.error);
    const kept = j.value.chat.messages.find((x: MessageView) => x.id === m.id)!;
    expect(dataOf(kept).doc.content).toMatchObject([
      { type: 'paragraph', attrs: { align: null } },
      { type: 'heading', attrs: { level: 2, align: null } },
      { type: 'table', content: [{ content: [{ attrs: { align: null, valign: null } }] }] },
    ]);
  });
});
