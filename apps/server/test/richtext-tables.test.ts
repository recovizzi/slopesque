// Texte riche tables (openspec: add-richtext-app, « Tableaux »), against the built server (dist/): merged cells, a
// mention and an image in cells accepted (the mention relabelled, the picture resolved, each cell's lines in the
// message's text); a ragged table, a too wide one, a sixth table refused.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import postgres from 'postgres';
import { mentionsOf } from '@slopesque/shared';
import { loadEnv } from '../src/config/env.js';
import { dbUp, harness, type Player } from './richtext-harness.js';
import { at, dataOf, doc, line, media, t, table, td } from './richtext-fixtures.js';

const { newRoom, player, upload, post, refused, start, stop } = harness(23203);

describe.skipIf(!dbUp)('Texte riche tables', () => {
  let db: postgres.Sql;
  const players: Player[] = [];
  const pair = async () => {
    const key = newRoom();
    const a = await player('Léa', key),
      b = await player('Hugo', key);
    players.push(a, b);
    return { key, a, b };
  };
  beforeAll(async () => {
    await start();
    db = postgres(loadEnv().DATABASE_URL, { max: 1, onnotice: () => {} });
  }, 20_000);
  afterAll(async () => {
    for (const x of players) x.s.close();
    await db?.end();
    stop();
  });

  it('a table: merged cells, a mention and an image in its cells; a malformed or too big one refused', async () => {
    const { a, b } = await pair();
    const img = await upload(a, 'chat');
    const cell = (text: string) => line(t(text));
    const m = await post(
      a,
      b,
      doc(
        'Scores',
        table(
          [td([cell('Joueur')], 1, 1, true), td([cell('Points')], 1, 1, true)],
          [td([line(at(b.id, 'Hug'))]), td([cell('+120')])],
          [td([media('image', img.id)], 2)],
        ),
      ),
    );
    const data = dataOf(m);
    expect(data.pictures[img.id]).not.toBeNull();
    expect(mentionsOf(m.data)).toEqual([{ id: b.id, at: expect.any(Number), len: 5 }]);
    const [row] = await db`select text from messages where id = ${m.id}`;
    expect(row!.text).toBe('Scores\nJoueur\nPoints\n@Hugo\n+120');
    const ragged = table([td([cell('a')]), td([cell('b')])], [td([cell('c')], 1, 2)]);
    expect(await refused(a, doc('x', ragged))).toBe('Ce tableau est mal formé.');
    const wide = table(Array.from({ length: 9 }, () => td([cell('x')])));
    expect(await refused(a, doc('x', wide))).toBeTruthy();
    const one = table([td([cell('x')])]);
    expect(await refused(a, doc('x', one, one, one, one, one, one))).toBe('5 tableaux au plus dans un document.');
  });
});
