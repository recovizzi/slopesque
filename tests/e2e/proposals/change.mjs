// Within the 15 minutes: Léa edits a proposition (the banner, « Enregistrer », « · modifiée » at both, her rating kept,
// no new chat line), then deletes another one (the confirmation, gone for both, its chat line too).
import { check, shot, until } from '../lib.mjs';
import { P2 } from './order.mjs';
import { card, closeReader, note, openApp, pane, publish, rate, text, write } from './setup.mjs';

export const P2V2 = `${P2} (v2)`;
export const P3 = 'Un tournoi le vendredi soir';
const lines = frame => frame.locator('li.msg.sys .msg-proposal');

export async function editing({ h, g }) {
  const before = await lines(h.frame).count();
  await card(g.frame, P2).locator('.rt-card-open').first().click();
  const foot = g.frame.locator('.reader');
  await foot.waitFor();
  check(
    (await foot.getByRole('button', { name: /^Modifier · encore \d+ min$/ }).count()) === 1 &&
      (await foot.getByRole('button', { name: 'Supprimer' }).count()) === 1,
    'proposals: the reader’s foot: « Modifier · encore N min » and « Supprimer » for its author',
  );
  await closeReader(g);
  await card(g.frame, P2).getByRole('button', { name: 'Modifier' }).click();
  const banner = pane(g.frame).locator('.rt-banner');
  await banner.waitFor();
  check(
    (await text(banner)).includes('Modifier ta proposition'),
    'proposals: the edit banner « Modifier ta proposition »',
  );
  check(/modifiable encore \d+ min/.test(await text(banner)), 'proposals: the banner says « modifiable encore N min »');
  await shot(g.page, 'proposals-edit');
  const title = pane(g.frame).getByPlaceholder('Titre (obligatoire)');
  check((await title.inputValue()) === P2, 'proposals: the editor opens on the proposition');
  await title.fill(P2V2);
  await banner.getByRole('button', { name: 'Enregistrer' }).click();
  check(
    await until(async () => (await g.frame.locator('.toast-text', { hasText: 'Proposition modifiée.' }).count()) > 0),
    'proposals: the toast « Proposition modifiée. »',
  );
  await pane(g.frame).locator('.proposal-app').waitFor();
  check(await until(async () => (await card(g.frame, P2V2).count()) === 1), 'proposals: Léa’s card has the new title');
  check((await text(card(g.frame, P2V2))).includes('· modifiée'), 'proposals: « · modifiée » on Léa’s card');
  check((await note(card(g.frame, P2V2))).includes('Toi : 3/10'), 'proposals: her rating stays after the edit');
  check(await until(async () => (await card(h.frame, P2V2).count()) === 1), 'proposals: Hugo sees the new title live');
  check((await text(card(h.frame, P2V2))).includes('· modifiée'), 'proposals: « · modifiée » on Hugo’s card');
  check(
    (await lines(h.frame).count()) === before && (await lines(g.frame).count()) === before,
    'proposals: an edit adds no chat line',
  );
}

export async function deleting({ h, g }) {
  const before = await lines(h.frame).count();
  await write(g.frame, P3, 'Un petit tournoi de Tarot, chacun apporte à manger.');
  await publish(g.frame);
  check(
    await until(async () => (await lines(h.frame).count()) === before + 1),
    'proposals: a new line for the new proposition',
  );
  check(await until(async () => (await card(h.frame, P3).count()) === 1), 'proposals: Hugo sees it');
  await rate(h.frame, P3, '5');
  check(
    await until(async () => (await note(card(g.frame, P3))).includes('1 avis')),
    'proposals: Hugo’s rating of it counts',
  );

  await card(g.frame, P3).getByRole('button', { name: 'Supprimer' }).click();
  const dialog = g.frame.getByRole('alertdialog', { name: 'Supprimer ta proposition ?' });
  await dialog.waitFor();
  check(
    (await text(dialog)).includes(`« ${P3} » disparaît pour tout le monde, avec son avis. Possible encore`),
    'proposals: the confirmation names the title and its avis',
  );
  await shot(g.page, 'proposals-delete');
  await dialog.getByRole('button', { name: 'Supprimer' }).click();
  check(
    await until(async () => (await g.frame.locator('.toast-text', { hasText: 'Proposition supprimée.' }).count()) > 0),
    'proposals: the toast « Proposition supprimée. »',
  );
  check(await until(async () => (await card(g.frame, P3).count()) === 0), 'proposals: gone from Léa’s list');
  check(await until(async () => (await card(h.frame, P3).count()) === 0), 'proposals: gone from Hugo’s list, live');
  check(
    await until(async () => (await lines(h.frame).count()) === before && (await lines(g.frame).count()) === before),
    'proposals: its chat line is gone at both',
  );
  check(!(await h.frame.locator('li.msg.sys', { hasText: P3 }).count()), 'proposals: no line still names it');
  await openApp(h.frame);
}
