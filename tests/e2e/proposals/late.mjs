// 15 minutes later (the propositions' `created_at` set back 20 minutes in the suite's own database, no waiting): a
// panel opened afresh shows no « encore N min », no « Modifier », no « Supprimer »; a forced intent is refused by the
// server with its message. Skipped, said so, where the suite cannot reach its database (the production stack).
import { check, until } from '../lib.mjs';
import { P1 } from './write.mjs';
import { P2V2 } from './change.mjs';
import { connectAs } from '../socket.mjs';
import { card, openApp } from './setup.mjs';
import { sql } from './sql.mjs';

export async function tooLate({ G, key }) {
  if (sql('SELECT 1') === null) {
    console.log('(proposals: the 15-minute refusals are skipped: no access to the database of this stack)');
    return;
  }
  const updated = sql(
    `UPDATE proposals SET created_at = now() - interval '20 minutes', edit_opened_at = NULL
     WHERE room_id = (SELECT id FROM rooms WHERE key = '${key}') RETURNING id`,
  );
  check(
    updated.split('\n').filter(l => /^\d+$/.test(l)).length === 2,
    'proposals: the two propositions are aged by 20 minutes',
  );

  const second = await G.open({ w: 360, h: 620 });
  await second.frame.locator('.app-rail').waitFor({ timeout: 15000 });
  await openApp(second.frame);
  const aged = card(second.frame, P2V2);
  check(await until(async () => (await aged.count()) === 1), 'proposals: a fresh panel of Léa lists them');
  for (const title of [P1, P2V2]) {
    const c = card(second.frame, title);
    check((await c.getAttribute('class')).includes('is-mine'), `proposals: « ${title} » is still hers`);
    check((await c.locator('.proposal-left').count()) === 0, `proposals: « ${title} »: no « encore N min »`);
    check(
      (await c.getByRole('button', { name: 'Modifier' }).count()) === 0,
      `proposals: « ${title} »: no « Modifier »`,
    );
    check(
      (await c.getByRole('button', { name: 'Supprimer' }).count()) === 0,
      `proposals: « ${title} »: no « Supprimer »`,
    );
  }
  await aged.locator('.rt-card-open').first().click();
  const reader = second.frame.locator('.reader');
  await reader.waitFor();
  check(
    (await reader.getByRole('button', { name: /^Modifier/ }).count()) === 0 &&
      (await reader.getByRole('button', { name: 'Supprimer' }).count()) === 0,
    'proposals: the reader’s foot has neither « Modifier » nor « Supprimer »',
  );
  await second.page.close();

  // the server itself refuses, whatever the panel shows
  const lea = await connectAs(G, key);
  const list = await lea.emitWithAck('proposal:list', { sort: 'date', offset: null });
  const id = list.value.items.find(i => i.title === P2V2).id;
  const open = await lea.emitWithAck('proposal:start-edit', { id });
  check(
    !open.ok && open.error === 'Cette proposition ne peut plus être modifiée.',
    `proposals: edit-open refused (${open.error})`,
  );
  const doc = (await lea.emitWithAck('proposal:get', { id })).value.doc;
  const edit = await lea.emitWithAck('proposal:edit', { id, doc });
  check(
    !edit.ok && edit.error === 'Cette proposition ne peut plus être modifiée.',
    `proposals: edit refused (${edit.error})`,
  );
  const del = await lea.emitWithAck('proposal:remove', { id });
  check(
    !del.ok && del.error === 'Cette proposition ne peut plus être supprimée.',
    `proposals: delete refused (${del.error})`,
  );
  const rated = await lea.emitWithAck('proposal:rate', { id, value: 6 });
  check(rated.ok, 'proposals: but a rating is still accepted, any time later');
  lea.close();
}
