// The /activity window on a card game (openspec: update-chat-commands, decision 12): Léa (A, not the host) writes
// « /activity poker » — a game of several numbers of players, none written —: the window opens on the card games, the
// Texas Hold'em's row marked and its number of players focused, nothing sent (no vote). The games' cards share one
// width, their numbers in a column of their own; at 360 px the numbers go under each game, nothing overflows.
// Captures: the window asked, at the usual width and at 360 px.
import { check, shot, until } from '../lib.mjs';
import { closeSmall, overflows, say, smallPanel } from './helpers.mjs';
import { fieldValue } from '../field.mjs';

/** Each game's card and its numbers of players (null: none, the Coinche), in the window of `frame`. */
const rows = frame =>
  frame.locator('.act-format-row').evaluateAll(lis =>
    lis.map(li => {
      const r = e => {
        const b = e.getBoundingClientRect();
        return { left: b.left, top: b.top, width: b.width, height: b.height, bottom: b.bottom };
      };
      const seats = li.querySelector('.act-seats');
      const label = li.querySelector('.act-seats small'),
        counts = li.querySelector('.act-seats .seg-group');
      return {
        card: r(li.querySelector('.act-format')),
        seats: seats && r(seats),
        label: label && r(label),
        counts: counts && r(counts),
      };
    }),
  );
const oneWidth = all => all.every(x => Math.abs(x.card.width - all[0].card.width) < 0.5);

export async function activityWindow({ A, a, b }) {
  const votes = await b.frame.locator('.msg.vote').count();
  await say(a.frame, '/activity poker');
  const asked = a.frame.locator('.act-format-row.is-asked');
  check(
    await until(async () => (await asked.count()) === 1 && (await asked.textContent()).startsWith("Texas Hold'em")),
    "/activity poker (no number): the window on the card games, the Texas Hold'em's row marked",
  );
  check(
    await until(() =>
      a.frame.evaluate(() => !!document.activeElement?.matches('.act-format-row.is-asked [aria-pressed="true"]')),
    ),
    "/activity poker: its number of players focused (the table's), to choose one",
  );
  check(
    (await fieldValue(a.frame.locator('[data-name="text"]'))) === '' &&
      (await b.frame.locator('.msg.vote').count()) === votes,
    '/activity poker: the field emptied, nothing sent (no vote before the game is chosen)',
  );
  const usual = await rows(a.frame),
    seated = usual.filter(x => x.seats);
  check(
    usual.length === 4 &&
      oneWidth(usual) &&
      seated.length === 3 &&
      seated.every(
        x => Math.abs(x.seats.left - seated[0].seats.left) < 0.5 && x.seats.left > x.card.left + x.card.width,
      ),
    `the games' cards one width (${usual.map(x => x.card.width.toFixed(0)).join(', ')} px), their numbers in a column beside them`,
  );
  check(
    seated.every(x => x.label && x.counts && x.label.bottom <= x.counts.top + 0.5 && x.label.top < x.counts.top),
    '« Joueurs » above the counts of each game (the description keeps the width)',
  );
  await shot(a.page, '07-activity-asked');
  await a.frame.locator('.act-picker [aria-label="Fermer"]').click();

  // ---- at 360 px: one width still, the numbers under each game, nothing overflows
  const small = await smallPanel(A);
  await say(small.frame, '/activity cartes');
  await until(async () => (await small.frame.locator('.act-format-row').count()) === 4);
  const narrow = await rows(small.frame);
  const seatedNarrow = narrow.filter(x => x.seats),
    overflow = await overflows(small.frame, '.act-picker');
  check(
    oneWidth(narrow) && seatedNarrow.every(x => x.seats.top >= x.card.bottom - 0.5),
    `360 px: the games one width (${narrow[0].card.width.toFixed(0)} px), their numbers under them`,
  );
  check(
    seatedNarrow.every(
      x => x.label.left < x.counts.left && x.label.top >= x.counts.top - 0.5 && x.label.bottom <= x.counts.bottom + 0.5,
    ),
    `360 px: « Joueurs » beside the counts (${seatedNarrow.map(x => `${x.label.left.toFixed(0)}/${x.label.top.toFixed(0)} ${x.counts.left.toFixed(0)}/${x.counts.top.toFixed(0)}`).join(', ')})`,
  );
  check(overflow.length === 0, `360 px: nothing overflows (${overflow.join(', ')})`);
  await shot(small.page, '07-activity-seats-360');
  await small.frame.locator('.act-picker [aria-label="Fermer"]').click();
  await closeSmall(small, a);
}
