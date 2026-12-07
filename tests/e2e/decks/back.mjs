// Léa's back edited again (openspec: add-decks-app, « Un dos de carte »): the trump's controls (zoom, « Recentrer »,
// « Changer l'image… », the way back: « Remettre l'image »), a file dropped on the view replaces its picture and
// « Remettre l'image » brings the stored one back, then a picture pasted (Ctrl+V, no click first: the focus left on
// <body> by the button disabled) replaces it and is saved: the back on the table is a new picture. Light and dark,
// 780 and 360 px.
import { check, until } from '../lib.mjs';
import { png } from '../page.mjs';
import { toRoom } from '../apps.mjs';
import { both, dropFile, narrow, openApp, pane, pasteFile } from './setup.mjs';

const openBack = async fr => {
  await pane(fr).getByRole('tab', { name: /^Dos/ }).click();
  await pane(fr).getByRole('button', { name: 'Dos de Léa', exact: true }).click();
  await pane(fr).locator('.dk-frame-svg image.dk-bleed').waitFor({ timeout: 8000 });
};

export async function backPicture({ G, g }) {
  const f = g.frame,
    app = pane(f);
  await openApp(f);
  const pile = app.getByRole('button', { name: 'Dos de Léa', exact: true });
  await app.getByRole('tab', { name: /^Dos de cartes/ }).click();
  const before = await pile.locator('image').first().getAttribute('href');
  await openBack(f);
  const revert = app.getByRole('button', { name: 'Remettre l’image' }),
    bleed = app.locator('.dk-frame-svg image.dk-bleed');
  check(
    (await app.getByRole('slider', { name: 'Zoom' }).count()) === 1 &&
      (await app.getByRole('button', { name: 'Recentrer' }).isEnabled()) &&
      (await app.getByRole('button', { name: 'Changer l’image…' }).count()) === 1 &&
      (await revert.isDisabled()),
    'decks: the back has the trump’s controls — zoom, Recentrer, Changer l’image…, Remettre l’image',
  );
  await both(g, '60g-decks-back-edit');
  const stored = await bleed.getAttribute('href');
  check(
    await dropFile(f, app.locator('.dk-sheet[data-dropzone]'), 'foret.png', await png(f, 500, 700, '#2a9d8f')),
    'decks: a file dragged over the back — the view says where to drop it',
  );
  check(
    (await until(async () => (await bleed.getAttribute('href')) !== stored, 8000)) && (await revert.isEnabled()),
    'decks: the file dropped on the back replaces its picture',
  );
  await revert.click();
  check(
    (await bleed.getAttribute('href')) === stored && (await revert.isDisabled()),
    'decks: « Remettre l’image » brings the stored picture back',
  );
  await pasteFile(f, 'capture.png', await png(f, 800, 450, '#f4a261'));
  check(
    await until(async () => (await bleed.getAttribute('href')) !== stored, 8000),
    'decks: a picture pasted (no click first) replaces the back’s',
  );
  await app.getByRole('button', { name: 'Enregistrer' }).click();
  check(
    await until(
      async () => (await pile.count()) === 1 && (await pile.locator('image').first().getAttribute('href')) !== before,
      10000,
    ),
    'decks: the pasted picture saved — the back on the table is a new one',
  );
  await narrow(G, [['60g-decks-back-edit', openBack]]);
  await app.getByRole('tab', { name: /^Atouts du Tarot/ }).click();
  await toRoom(f);
}
