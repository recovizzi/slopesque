// The propositions' 30 days (openspec: data-retention, add-proposals-app), against the built server (dist/): one
// published more than 30 days ago is purged (`purge:run`) with its ratings, its picture references and its chat line,
// its image freed by the same run's media sweep; a younger one stays; a click on the purged one reads « plus disponible ».
// The console: a command that reads purges nothing (the background jobs are the server's), `purge:run` says what it
// deleted.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { RETENTION } from '@slopesque/shared';
import { dbUp, startServer, type Server } from './support/server.js';
import { upload } from './support/media.js';
import { doc, media, p, t } from './support/richtext-fixtures.js';
import { proposals } from './support/proposals.js';

let srv: Server;
const { room, publish, refusal, value, aged } = proposals(() => srv);
const sql = () => srv.db;

const count = async (table: 'proposal_ratings' | 'proposal_media', id: number) =>
  Number((await sql()`select count(*) as n from ${sql()(table)} where proposal_id = ${id}`)[0]!.n);

describe.skipIf(!dbUp)('Propositions: 30 days of life', () => {
  beforeAll(async () => {
    srv = await startServer();
  });
  afterAll(() => srv?.stop());

  it('is 30 days', () => expect(RETENTION.proposals).toBe(30 * 24 * 3600_000));

  it('purges a proposition older than 30 days with its ratings, pictures and chat line; a younger one stays', async () => {
    const {
      players: [lea, max],
    } = await room('Léa', 'Max');
    const img = await upload(lea, 'proposal');
    const old = await publish(lea, doc('Vieille', p(t('x')), media('image', img.id)));
    const young = await publish(lea, doc('Jeune', p(t('y'))));
    for (const id of [old, young]) await value(max, 'proposal:rate', { id, value: 7 });
    const [{ message_id: line }] = await sql()<
      [{ message_id: number }]
    >`select message_id from proposals where id = ${old}`;
    expect([await count('proposal_ratings', old), await count('proposal_media', old)]).toEqual([1, 1]);
    await sql()`update media set created_at = now() - interval '2 hours' where id = ${img.id}`;
    await aged(old, RETENTION.proposals + 3600_000);
    await aged(young, RETENTION.proposals - 3600_000);

    expect(await srv.admin('purge:run')).toContain('1 proposition(s)');

    expect(await sql()`select id from proposals where id in ${sql()([old, young])}`).toEqual([{ id: young }]);
    expect([await count('proposal_ratings', old), await count('proposal_media', old)]).toEqual([0, 0]);
    expect(await count('proposal_ratings', young)).toBe(1);
    expect(await sql()`select 1 from messages where id = ${line}`).toHaveLength(0);
    expect(await sql()`select 1 from media where id = ${img.id}`).toHaveLength(0);
    // a click on the purged one's line, a moment later
    expect(await refusal(max, 'proposal:get', { id: old })).toBe("Cette proposition n'est plus disponible.");
    expect((await value<{ id: number }>(max, 'proposal:get', { id: young })).id).toBe(young);
  });

  it("the console's commands purge nothing but purge:run, which counts what it deleted", async () => {
    const key = await srv.room();
    // the server's own pass at its start is over by the time a console has started
    expect(await srv.admin('rooms:list', '--search', key)).toContain(key);
    const [{ id: roomId }] = await sql()<[{ id: string }]>`select id from rooms where key = ${key}`;
    const [{ id: old }] = await sql()<[{ id: number }]>`insert into messages (room_id, kind, text, created_at)
      values (${roomId}, 'system', 'Vieux', now() - ${`${RETENTION.messages + 3600_000} milliseconds`}::interval)
      returning id`;
    expect(await srv.admin('rooms:list', '--search', key)).toContain(key);
    expect(await sql()`select 1 from messages where id = ${old}`).toHaveLength(1); // a reading command purged nothing
    const [{ n }] = await sql()<[{ n: number }]>`select count(*)::int as n from messages
      where created_at < now() - ${`${RETENTION.messages} milliseconds`}::interval`;
    expect(n).toBeGreaterThanOrEqual(1);
    expect(await srv.admin('purge:run')).toContain(`Purge : ${n} message(s),`);
    expect(await sql()`select 1 from messages where id = ${old}`).toHaveLength(0);
  });
});
