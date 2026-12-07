// Léa's creations in the Paquets de cartes app (openspec: add-decks-app): the app empty (Classique, the dotted card),
// a trump set created and three files imported at once (atout-7.png and excuse.png by their names, an animated GIF to
// the 1: it stays animated), a trump framed again (a file dropped on it replaces its picture, dragged, saved), two cards swapped by a drag (the 7's
// picture to the 12), then a back created (its picture chosen first, « Miroir » left off). Light and dark, 360 px.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { ROOT, check, shot, until } from '../lib.mjs';
import { png } from '../page.mjs';
import { toRoom } from '../apps.mjs';
import { both, dropFile, narrow, openApp, pane } from './setup.mjs';

const GIF = readFileSync(path.join(ROOT, 'apps/server/test/fixtures/blink.gif')); // 64 × 192, 4 pictures
const art = (app, name) => app.locator(`.dk-item button[aria-label^="${name}"] svg.has-art`);

async function center(loc) {
  const b = await loc.boundingBox();
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
}

export async function creations({ G, g }) {
  const f = g.frame,
    app = pane(f);
  await openApp(f);
  check(
    (await until(async () => (await app.getByText('0/10').count()) === 1)) &&
      (await app.getByRole('button', { name: 'Classique, le jeu de Slopesque (par défaut)' }).count()) === 1 &&
      (await app.getByRole('button', { name: 'Nouveau jeu d’atouts' }).count()) === 1,
    'decks: the app empty — Classique first, the dotted card, 0/10',
  );
  await both(g, '60a-decks-empty');

  // ---- a new set, three files imported at once
  await app.getByRole('button', { name: 'Nouveau jeu', exact: true }).click();
  const name = app.getByRole('textbox', { name: 'Nom du jeu' });
  check(
    (await until(async () => (await name.count()) === 1)) && (await name.inputValue()) === 'Atouts de Léa',
    'decks: « Nouveau jeu » creates « Atouts de Léa » and opens it',
  );
  const chooser = g.page.waitForEvent('filechooser');
  await app.getByRole('button', { name: 'Importer des images…' }).click();
  await (
    await chooser
  ).setFiles([
    { name: 'atout-7.png', mimeType: 'image/png', buffer: await png(f, 600, 840, '#7b2cbf') },
    { name: 'excuse.png', mimeType: 'image/png', buffer: await png(f, 500, 500, '#ef476f') },
    { name: 'clin.gif', mimeType: 'image/gif', buffer: GIF },
  ]);
  check(
    await until(async () => (await app.locator('.dk-count', { hasText: '3/22' }).count()) === 1, 20000),
    'decks: three files imported — 3/22',
  );
  check(
    (await art(app, 'Atout 7').count()) === 1 &&
      (await art(app, 'Excuse').count()) === 1 &&
      (await app.locator('.dk-item button[aria-label="Atout 1"] svg image.art-move').count()) === 1,
    'decks: atout-7.png on the 7, excuse.png on the Excuse, the GIF on the 1 and still animated',
  );
  await both(g, '60b-decks-set');

  // ---- the 7 framed again: its picture dragged, saved
  await app.getByRole('button', { name: 'Atout 7', exact: true }).click();
  const svg = app.locator('.dk-frame-svg');
  await until(async () => (await svg.locator('image.dk-bleed').count()) === 1, 8000);
  await both(g, '60c-decks-frame');
  const bleed = svg.locator('image.dk-bleed'),
    stored = await bleed.getAttribute('href');
  check(
    await dropFile(f, app.locator('.dk-sheet[data-dropzone]'), 'neige.png', await png(f, 640, 480, '#06d6a0'), () =>
      shot(g.page, '60c-decks-frame-drop'),
    ),
    'decks: a file dragged over the trump framed — the view says where to drop it',
  );
  check(
    (await until(async () => (await bleed.getAttribute('href')) !== stored, 8000)) &&
      (await app.getByRole('button', { name: 'Enregistrer' }).isEnabled()),
    'decks: the file dropped on the 7 replaces its picture, « Enregistrer » ready',
  );
  const c = await center(svg);
  await g.page.mouse.move(c.x, c.y);
  await g.page.mouse.down();
  await g.page.mouse.move(c.x + 30, c.y + 20, { steps: 5 });
  await g.page.mouse.up();
  await app.getByRole('button', { name: 'Enregistrer' }).click();
  check(
    await until(
      async () => (await app.locator('.dk-frame-svg').count()) === 0 && (await art(app, 'Atout 7').count()) === 1,
      10000,
    ),
    'decks: the 7 framed again and saved, back on the table',
  );

  // ---- the 7 dragged onto the 12: their pictures swapped
  const from = await center(app.getByRole('button', { name: 'Atout 7', exact: true })),
    to = await center(app.getByRole('button', { name: 'Atout 12 (Classique)', exact: true }));
  await g.page.mouse.move(from.x, from.y);
  await g.page.mouse.down();
  await g.page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, { steps: 6 });
  await g.page.mouse.move(to.x, to.y, { steps: 6 });
  await g.page.mouse.up();
  check(
    await until(async () => (await art(app, 'Atout 12').count()) === 1 && (await art(app, 'Atout 7').count()) === 0),
    'decks: the 7 dropped on the 12 — the 12 has its picture, the 7 is Classique again',
  );

  // ---- a back: its picture first, then « Créer le dos »
  await app.getByRole('button', { name: 'Mes jeux d’atouts' }).click();
  await app.getByRole('tab', { name: /^Dos de cartes/ }).click();
  await app.getByRole('button', { name: 'Nouveau dos', exact: true }).click();
  check(
    (await app.getByRole('button', { name: 'Créer le dos' }).isDisabled()) === true,
    'decks: a new back asks for its picture first',
  );
  const pick = g.page.waitForEvent('filechooser');
  await app.getByRole('button', { name: 'Choisir une image…' }).click();
  await (await pick).setFiles({ name: 'lac.png', mimeType: 'image/png', buffer: await png(f, 700, 500, '#118ab2') });
  await until(async () => await app.getByRole('button', { name: 'Créer le dos' }).isEnabled(), 8000);
  await both(g, '60d-decks-back-new');
  await app.getByRole('button', { name: 'Créer le dos' }).click();
  check(
    await until(async () => (await app.getByRole('button', { name: 'Dos de Léa', exact: true }).count()) === 1, 10000),
    'decks: « Dos de Léa » created, on the table of the backs (2/10)',
  );
  await both(g, '60e-decks-backs');
  await app.getByRole('tab', { name: /^Atouts du Tarot/ }).click();
  await both(g, '60f-decks-home');
  await narrow(G, [
    ['60f-decks-home', async () => {}],
    [
      '60b-decks-set',
      fr =>
        pane(fr)
          .getByRole('button', { name: /^Atouts de Léa/ })
          .click(),
    ],
    ['60c-decks-frame', fr => pane(fr).getByRole('button', { name: 'Atout 12', exact: true }).click()],
  ]);
  await toRoom(f);
}
