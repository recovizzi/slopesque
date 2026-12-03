// Texte riche alignments (openspec: add-richtext-app, « Format du document validé par le serveur », decision 12),
// against the built server (dist/): a centred paragraph, a heading on the right, a cell on the right and a merged cell
// in the middle kept and shown as sent; an unknown alignment refused; a document kept before the alignments (none
// written) shown left and top.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import postgres from 'postgres';
import type { MessageView, RoomState } from '@slopesque/shared';
import { loadEnv } from '../src/config/env.js';
import { dbUp, harness, type Player } from './richtext-harness.js';
import { dataOf, doc, line, t, table, td } from './richtext-fixtures.js';

const { ask, newRoom, player, post, refused, start, stop } = harness(23204);

describe.skipIf(!dbUp)('Texte riche alignments', () => {
  let db: postgres.Sql;
  const players: Player[] = [];
  beforeAll(async () => {
    await start();
    db = postgres(loadEnv().DATABASE_URL, { max: 1, onnotice: () => {} });
  }, 20_000);
  afterAll(async () => {
    for (const x of players) x.s.close();
    await db?.end();
    stop();
  });

  it('keeps the alignments sent, refuses an unknown one, reads a kept document without them as left and top', async () => {
    const key = newRoom();
    const a = await player('Léa', key),
      b = await player('Hugo', key);
    players.push(a, b);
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
    await db`update messages set data = jsonb_set(data, '{doc}', ${db.json(old)}) where id = ${m.id}`;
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
