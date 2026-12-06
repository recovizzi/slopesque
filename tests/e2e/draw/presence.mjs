// The retour of 2026-12-06 (3) (openspec add-draw-motion M17, décision 27): « Faire évoluer » makes the layer visible
// all its evolution — a rectangle drawn with the scope « Image » on frame 3 of 5 (visible there only), the frames 3 to
// 5 chosen, « Faire évoluer »: its span now covers frames 3 to 5.
import { check, shot, until } from '../lib.mjs';
import { scopeTo } from './animation.mjs';
import { fiveFrames, rectangle } from './round4.mjs';
import { toHome } from './setup.mjs';

const strip = app => app.getByRole('region', { name: 'Frise des images' });

export async function evolveVisible(p) {
  const app = await fiveFrames(p);
  const cell = n => strip(app).locator(`.draw-frame[aria-label^="Image ${n},"]`);
  await cell(3).click();
  await scopeTo(p, app, 'Image');
  await rectangle(p, app);
  const row = app.locator('.draw-layer').first();
  const ends = async () =>
    (
      await Promise.all(
        ['Première', 'Dernière'].map(w =>
          row.getByRole('button', { name: new RegExp(`^${w} image du calque`) }).getAttribute('aria-label'),
        ),
      )
    )
      .map(t => t?.split(': ')[1])
      .join('-');
  check(await until(async () => (await ends()) === '3-3'), `draw: the rectangle on frame 3 only (${await ends()})`);
  await cell(3).click();
  await p.page.keyboard.press('Shift+ArrowRight');
  await p.page.keyboard.press('Shift+ArrowRight');
  await row.getByRole('button', { name: 'Actions du calque' }).click();
  await p.frame.getByRole('menuitem', { name: 'Faire évoluer' }).click();
  check(
    await until(async () => (await ends()) === '3-5'),
    `draw: « Faire évoluer » on frames 3 to 5 — the layer visible all its evolution (${await ends()})`,
  );
  await shot(p.page, '82a-draw-evolve-visible');
  await scopeTo(p, app, 'Sélection');
  await toHome(p);
}
