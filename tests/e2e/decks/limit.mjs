// Ten creations at most (openspec: add-decks-app): Hugo creates ten sets (10/10, « Nouveau jeu » greyed, the alert),
// then deletes one: asked first, then 9/10.
import { check, until } from '../lib.mjs';
import { toRoom } from '../apps.mjs';
import { both, openApp, pane } from './setup.mjs';

export async function limit({ h }) {
  const f = h.frame,
    app = pane(f);
  await openApp(f);
  for (let i = 1; i <= 10; i++) {
    await app.getByRole('button', { name: 'Nouveau jeu', exact: true }).click();
    await app.getByRole('textbox', { name: 'Nom du jeu' }).waitFor();
    await app.getByRole('button', { name: 'Mes jeux d’atouts' }).click();
    await until(async () => (await app.getByText(`${i}/10`).count()) === 1);
  }
  check(
    (await app.getByText('10/10').count()) === 1 &&
      (await app.getByRole('button', { name: 'Nouveau jeu', exact: true }).isDisabled()) &&
      (await app.getByText(/^Dix créations sur dix/).count()) === 1,
    'decks: ten creations — 10/10, « Nouveau jeu » greyed, the alert',
  );
  await both(h, '63a-decks-full');

  await app.getByRole('button', { name: /^Atouts de Hugo 10,/ }).click();
  await app.getByRole('button', { name: 'Supprimer ce jeu' }).click();
  const dialog = f.getByRole('alertdialog');
  check(
    (await until(async () => (await dialog.count()) === 1)) &&
      (await dialog.getByText('Supprimer « Atouts de Hugo 10 » ?').count()) === 1,
    'decks: a deletion asked first',
  );
  await both(h, '63b-decks-delete');
  await dialog.getByRole('button', { name: 'Supprimer' }).click();
  check(
    await until(
      async () =>
        (await app.getByText('9/10').count()) === 1 &&
        (await app.getByRole('button', { name: /^Atouts de Hugo 10,/ }).count()) === 0 &&
        (await app.getByRole('button', { name: 'Nouveau jeu', exact: true }).isEnabled()),
    ),
    'decks: the set deleted — 9/10, « Nouveau jeu » back',
  );
  await toRoom(f);
}
