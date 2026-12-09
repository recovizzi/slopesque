// The crowns: Hugo sees « 1 avis »… never an average before his own rating, rates 7 from the reader's foot (by the
// keys) and sees « premier avis »; Léa sees the count rise with no average, rates her own 9 from the card and sees
// « les autres : 7/10 »; Hugo sees « les autres : 9/10 » live. The server sends no average to who did not rate.
import { check, until } from '../lib.mjs';
import { P1 } from './write.mjs';
import { connectAs } from '../socket.mjs';
import { card, note, pane, rate, text, closeReader } from './setup.mjs';

export async function ratings({ G, h, g, key }) {
  const mine = card(h.frame, P1);
  check((await note(mine)).includes('Ton envie ?'), 'proposals: before rating, « Ton envie ? » (Hugo)');
  check(!(await text(mine)).includes('les autres'), 'proposals: no average before Hugo rates');

  // Hugo rates from the reader
  await mine.locator('.rt-card-open').first().click();
  const reader = h.frame.locator('.reader');
  await reader.waitFor();
  const foot = reader.locator('.proposal-reader-rate');
  check((await text(foot)).includes('Ton envie ?'), 'proposals: the reader asks « Ton envie ? »');
  await rate(h.frame, P1, '7', foot);
  check(
    await until(async () => (await text(foot)).includes('Toi : 7/10')),
    'proposals: Hugo rates 7 in the reader: « Toi : 7/10 »',
  );
  check((await text(foot)).includes('premier avis'), 'proposals: nobody else rated: « premier avis »');
  await closeReader(h);
  check(
    await until(async () => (await note(card(h.frame, P1))).includes('Toi : 7/10')),
    'proposals: a rating given in the reader shows on the card',
  );

  // Léa: the count moves live, the average stays hidden
  const hers = card(g.frame, P1);
  check(await until(async () => (await note(hers)).includes('1 avis')), 'proposals: Léa sees « 1 avis » live');
  check(!(await text(hers)).includes('les autres'), 'proposals: still no average for Léa before her rating');
  check((await note(hers)).includes('Ton envie ?'), 'proposals: Léa is asked « Ton envie ? »');

  // rule 4 over the wire: the list and the reading carry no average to the one who did not rate
  const lea = await connectAs(G, key);
  const list = await lea.emitWithAck('proposal:list', { sort: 'date', offset: null });
  const item = list.value.items.find(i => i.title === P1);
  check(
    item?.rating.count === 1 &&
      item.rating.mine === null &&
      item.rating.othersAverage === null &&
      item.rating.othersCount === null,
    'proposals: proposal:list: the count, no average, before Léa’s rating',
  );
  const got = await lea.emitWithAck('proposal:get', { id: item.id });
  check(
    got.value.rating.othersAverage === null && got.value.rating.mine === null,
    'proposals: proposal:get: no average either',
  );
  lea.close();

  // Léa rates her own proposition from the card
  await rate(g.frame, P1, '9');
  check(
    await until(async () => (await note(hers)).includes('Toi : 9/10')),
    'proposals: the author may rate her own: « Toi : 9/10 »',
  );
  check(
    await until(async () => (await note(hers)).includes('les autres : 7/10 · 1 avis')),
    `proposals: Léa now sees « les autres : 7/10 · 1 avis » (${await note(hers)})`,
  );
  check(
    await until(async () => (await note(card(h.frame, P1))).includes('les autres : 9/10 · 1 avis')),
    'proposals: Hugo’s view follows live: « les autres : 9/10 · 1 avis »',
  );
  check((await note(card(h.frame, P1))).includes('Toi : 7/10'), 'proposals: his own rating is unchanged (7)');
  check((await pane(h.frame).locator('.proposal-card').count()) === 1, 'proposals: one proposition so far');
}
