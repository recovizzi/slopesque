// Rooms and account (openspec: game-session, player-account, game-panels): a fourth player creates a room (pending
// until the admin validates it), adds an unknown key (refused), renames a room, goes from one room to the other,
// renews his code (the old one then refused), changes the theme. `key`: a room of his own (votes and polls of the
// others' room are not his); `other`: another player's code, to end on a right one. Then a player's colour, seen by
// another player.
import { admin, check, player, shot, until } from '../lib.mjs';

const text = loc => loc.textContent().catch(() => '');

export async function roomsAccount({ key, other }) {
  const D = await player('light');
  const { page, frame } = await D.open();
  const welcome = frame.locator('.room-card.welcome');
  await welcome.waitFor();
  const code = (await welcome.locator('.code-text').textContent()).trim();
  await welcome.getByRole('button', { name: 'Continuer avec ce code' }).click();
  await frame.getByText('Aucun salon').waitFor();
  await frame.getByRole('button', { name: 'Choisir un salon' }).click();
  const drawer = frame.locator('.drawer-right');

  // ---- « Créer »: a new key, the room pending until an admin creates it
  await drawer.getByRole('button', { name: 'Créer', exact: true }).click();
  const created = (await text(frame.locator('.modal'))).match(/[A-Z0-9]{4}-[A-Z0-9]{4}/)?.[0];
  await frame.locator('.modal [name="roomName"]').fill('Mon salon');
  await frame.locator('.modal').getByRole('button', { name: 'Créer', exact: true }).click();
  check(
    !!created &&
      (await until(async () => (await text(frame.locator('.room-card'))).includes('attente'), 8000)) &&
      (await text(frame.locator('.room-card'))).includes(created),
    `room created by a player (${created}): « en attente » of the admin, its key shown`,
  );
  await shot(page, '19a-room-pending');
  admin('rooms:validate', created);
  if (await drawer.count()) await drawer.locator('[aria-label="Fermer"]').first().click();
  await frame.locator('.room-card').getByRole('button', { name: 'Réessayer' }).click();
  check(
    await until(async () => (await frame.locator('.chat-stage .chat').count()) === 1, 8000),
    'the admin validated it: « Réessayer » enters the room',
  );
  check(
    await until(async () => (await frame.locator('.person', { hasText: 'hôte' }).count()) === 1),
    'the room created: its first player hosts it',
  );

  // ---- an unknown key refused; the room of the others added; renamed; from one room to the other
  await frame.locator('.bar .avatar').click();
  await drawer.locator('.tab', { hasText: 'Extension' }).click();
  await drawer.getByRole('button', { name: '+ Ajouter' }).click();
  await frame.locator('[name="roomKey"]').fill('ZZZZ-ZZZZ');
  await frame.locator('.modal').getByRole('button', { name: 'Ajouter' }).click();
  check(
    await until(async () => (await text(frame.locator('.modal'))).includes('Salon inconnu')),
    'an unknown key: « Salon inconnu », not added',
  );
  await frame.locator('[name="roomKey"]').fill(key);
  await frame.locator('.modal').getByRole('button', { name: 'Ajouter' }).click();
  const row = k => drawer.locator('.room-row', { hasText: k });
  await row(key).waitFor();
  await row(created).getByRole('checkbox').click();
  await drawer.getByRole('button', { name: 'Renommer' }).click();
  await frame.locator('.modal [name="roomName"]').fill('Salon renommé');
  await frame.locator('.modal').getByRole('button', { name: 'Enregistrer' }).click();
  check(
    await until(async () => (await text(row(created).locator('b'))) === 'Salon renommé'),
    'a room renamed in my list',
  );
  await row(key).getByRole('button', { name: 'Rejoindre' }).click();
  check(
    (await until(async () => (await row(key).getByText('Actuel').count()) === 1, 8000)) &&
      (await until(
        async () => (await frame.locator('.chat-stage .msg', { hasText: 'Début de la conversation' }).count()) === 1,
        8000,
      )),
    "from one room to the other: the other room's chat",
  );

  // ---- the theme: Sombre, then back to the system's
  const theme = drawer.getByRole('combobox', { name: 'Thème' });
  const dark = () => frame.evaluate(() => getComputedStyle(document.body).colorScheme.includes('dark'));
  check(!(await dark()), 'theme: light before (the system of this browser)');
  await theme.selectOption('dark');
  check(await until(dark), 'theme: « Sombre » applied at once');
  await shot(page, '19b-theme-dark');
  await theme.selectOption('auto');

  // ---- « Renouveler mon code »: the same account, a new code; the old one is then refused
  await drawer.locator('.tab', { hasText: 'Profil' }).click();
  await frame.getByRole('button', { name: 'Changer de code utilisateur' }).click();
  await frame.locator('.code-modal .choice', { hasText: 'Renouveler mon code' }).click();
  const fresh = (await frame.locator('[name="codeInput"]').inputValue()).trim();
  await frame.locator('.code-modal').getByRole('button', { name: 'Continuer' }).click();
  await frame.locator('.code-modal').getByRole('checkbox', { name: "J'ai noté mon nouveau code" }).check();
  await frame.locator('.code-modal').getByRole('button', { name: 'Renouveler mon code' }).click();
  await until(async () => (await frame.locator('.code-modal').count()) === 0);
  await frame.getByRole('button', { name: 'Afficher le code' }).click();
  check(
    !!fresh &&
      fresh !== code &&
      (await until(async () => (await text(frame.locator('.drawer-right .code-text'))) === fresh)),
    `code renewed: Profil shows the new one (${fresh})`,
  );
  await frame.getByRole('button', { name: 'Changer de code utilisateur' }).click();
  await frame.locator('.code-modal .choice', { hasText: 'Reprendre un compte existant' }).click();
  await frame.locator('[name="codeInput"]').fill(code);
  await frame.locator('.code-modal').getByRole('button', { name: 'Continuer' }).click();
  check(
    await until(async () => (await text(frame.locator('.code-modal'))).includes('Ce code a été remplacé')),
    'the old code: « Ce code a été remplacé »',
  );
  // then a right one (another player's: not confirmed): the address's count of wrong codes back to zero — else this
  // old code would still count for 5 min (Redis keeps it), and a run started within them would find 2 tries left, not
  // 3 (pictures.mjs)
  await frame.locator('[name="codeInput"]').fill(other);
  await frame.locator('.code-modal').getByRole('button', { name: 'Continuer' }).click();
  check(
    await until(async () => (await text(frame.locator('.code-modal'))).includes('Tu reprends le compte')),
    'a right code then: found (the count of wrong codes back to zero)',
  );
  await page.keyboard.press('Escape');
  return D;
}

/** My colour (Profil): moved on the rainbow, applied 3 s later, seen by the others. */
export async function colour({ a, b }) {
  const hugo = () =>
    a.frame
      .locator('.person', { hasText: 'Hugo' })
      .locator('.avatar')
      .evaluate(e => e.style.getPropertyValue('--c'));
  const before = await hugo();
  await b.frame.locator('.bar .avatar').click();
  await b.frame.locator('.drawer-right .tab', { hasText: 'Profil' }).click();
  const range = b.frame.getByRole('slider', { name: 'Couleur' });
  const now = Number(await range.inputValue());
  await range.fill(String((now + 180) % 360));
  check(
    await until(async () => (await text(b.frame.locator('.drawer-right'))).includes('Appliquée dans 3 secondes')),
    'colour: moved, « Appliquée dans 3 secondes… »',
  );
  check(await until(async () => (await hugo()) !== before, 8000), "colour: applied, A sees B's new colour");
  await b.frame.locator('.drawer-right [aria-label="Fermer"]').click();
}
