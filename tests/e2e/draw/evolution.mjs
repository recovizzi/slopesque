// The evolution (openspec add-draw-motion, « Évolution : faire évoluer un calque », « le bandeau et les étapes »): a
// rectangle on a still Sticker page, « Faire évoluer » from the layer's « ⋯ » — the page becomes an animation of 10
// frames, the editor on the « Fin », the banner « ◆ Début | Fin ◆ · Douce ▾ · ✕ » —; on the Fin, the rectangle moved:
// the Début's thumbnail differs from the Fin's; « Ralentit » chosen; « Début » takes the playhead to the first frame;
// ✕ removes the evolution, Annuler brings it back.
import { check, shot, until } from '../lib.mjs';
import { blank, boardArea, centre, drag, grab, differ, tool, toHome } from './setup.mjs';

const strip = app => app.getByRole('region', { name: 'Frise des images' });
const counter = app =>
  strip(app)
    .locator('.draw-strip-count')
    .innerText()
    .then(t => t.replace(/\s+/g, ' ').trim());

export async function evolution(p) {
  const app = await blank(p, 'Sticker');
  const c = await centre(boardArea(app));
  await tool(app, 'Formes').click();
  await drag(p, [
    { x: c.x - 120, y: c.y - 30 },
    { x: c.x - 60, y: c.y + 30 },
  ]);
  await tool(app, 'Sélection').click();
  await app.getByRole('button', { name: 'Actions du calque' }).first().click();
  await p.frame.getByRole('menuitem', { name: 'Faire évoluer' }).click();
  const banner = app.getByRole('toolbar', { name: /^Évolution de / });
  check(
    await until(async () => (await banner.count()) === 1),
    'draw: « Faire évoluer » on a still page — the banner shows',
  );
  check((await counter(app)) === '10 / 10', `draw: an animation of 10 frames, on the Fin (${await counter(app)})`);
  const steps = banner.getByRole('group', { name: 'Étapes' });
  check(
    (await steps.getByRole('button', { name: 'Fin ◆' }).getAttribute('aria-pressed')) === 'true',
    'draw: « Fin ◆ » pressed',
  );

  // on the Fin, the rectangle moved to the right: the first and the last thumbnails differ
  await drag(p, [
    { x: c.x - 90, y: c.y },
    { x: c.x + 90, y: c.y },
  ]);
  const thumbs = strip(app).locator('.draw-frame img');
  const [first, last] = [thumbs.first(), thumbs.last()];
  await first.scrollIntoViewIfNeeded();
  await p.page.waitForTimeout(600);
  const box = async t => {
    const b = await t.boundingBox();
    return { x: Math.round(b.x), y: Math.round(b.y), width: Math.round(b.width), height: Math.round(b.height) };
  };
  const a = await grab(p, await box(first));
  await last.scrollIntoViewIfNeeded();
  await p.page.waitForTimeout(300);
  const b = await grab(p, await box(last));
  check(differ(a, b) > 20, 'draw: the Début’s thumbnail and the Fin’s differ (the frames are computed)');
  await shot(p.page, '79a-draw-evolution-end');

  await banner.getByRole('button', { name: /^Amorti : / }).click();
  await p.frame.getByRole('menuitemradio', { name: 'Ralentit' }).click();
  check(
    await until(async () => (await banner.getByRole('button', { name: 'Amorti : Ralentit' }).count()) === 1),
    'draw: « Ralentit » chosen — the banner says it',
  );
  await steps.getByRole('button', { name: '◆ Début' }).click();
  check(
    await until(async () => (await counter(app)) === '1 / 10'),
    `draw: « Début » takes the playhead to the first frame (${await counter(app)})`,
  );
  await banner.getByRole('button', { name: /^Supprimer l’évolution/ }).click();
  check(await until(async () => (await banner.count()) === 0), 'draw: ✕ — the evolution gone, the banner too');
  await app.getByRole('button', { name: /^Annuler/ }).click();
  check(await until(async () => (await banner.count()) === 1), 'draw: Annuler brings the evolution back');
  await toHome(p);
}
