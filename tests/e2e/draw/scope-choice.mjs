// Dessin, the scope « Image | Sélection | Toutes »: a segmented choice at the top of the strip's « ⋯ » (read,
// switched, inside a 360 px panel).
import { check, shot, until } from '../lib.mjs';
import { animatedProject, boxWithin, strip, toHome } from './setup.mjs';

/** the scope, a segmented choice — the chosen one checked, a click switches it, the menu stays open. */
export async function scopeChoice(p, label = '') {
  const app = await animatedProject(p);
  await strip(app).getByRole('button', { name: 'Actions sur les images' }).click();
  const scope = p.frame.getByRole('group', { name: 'Appliquer à' });
  const choice = name => scope.getByRole('menuitemradio', { name, exact: true });
  const checked = async () => {
    for (const name of ['Image', 'Sélection', 'Toutes'])
      if ((await choice(name).getAttribute('aria-checked')) === 'true') return name;
    return null;
  };
  check(
    (await scope.getByRole('menuitemradio').count()) === 3 && (await checked()) === 'Sélection',
    `draw${label}: the scope at the top of the strip’s « ⋯ » — three choices, « Sélection » checked (${await checked()})`,
  );
  await choice('Toutes').click();
  check(
    (await until(async () => (await checked()) === 'Toutes')) && (await scope.count()) === 1,
    `draw${label}: a click on « Toutes » checks it, the menu stays open (${await checked()})`,
  );
  const box = await scope.boundingBox();
  const editor = await app.locator('.draw-editor').boundingBox();
  const tops = new Set(
    await Promise.all(['Image', 'Sélection', 'Toutes'].map(async n => Math.round((await choice(n).boundingBox()).y))),
  );
  check(
    boxWithin(box, editor) && tops.size === 1,
    `draw${label}: the segmented scope on one row inside the editor (${Math.round(box.width)}×${Math.round(box.height)})`,
  );
  await shot(p.page, `81a-draw-scope-segmented${label ? '-narrow' : ''}`);
  await choice('Sélection').click();
  await p.page.keyboard.press('Escape');
  await toHome(p);
}
