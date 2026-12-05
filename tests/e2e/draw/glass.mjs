// The editor's glass tone (openspec add-draw-motion, « Interface sombre ou givrée »): the theme button at the left of
// « Aide » turns the interface frost — its windows too —, readable over a white board, kept on the device: Dessin
// closed and opened again is still frost; the button turns it back to dark.
import { check, until } from '../lib.mjs';
import { contrastOverWhite } from './options.mjs';
import { blank, pane, toHome } from './setup.mjs';

export async function frost(m) {
  const app = await blank(m);
  const root = app.locator('.draw-editor');
  const tone = () => root.getAttribute('data-glass');
  check((await tone()) === 'dark', 'draw: the interface is dark by default');

  const theme = app.getByRole('button', { name: /^Interface sombre — passer à la givrée/ });
  const help = app.getByRole('button', { name: /^Aide/ });
  const [a, b] = [await theme.boundingBox(), await help.boundingBox()];
  check(a.x + a.width <= b.x + 1 && Math.abs(a.y - b.y) < 2, 'draw: the theme button is at the left of « Aide »');

  await theme.click();
  check(await until(async () => (await tone()) === 'frost'), 'draw: a click makes the interface frost');
  check(
    (await app.getByRole('button', { name: /^Interface givrée — passer à la sombre/ }).count()) === 1,
    'draw: its tooltip now names the frost interface and the next',
  );
  await app.getByRole('button', { name: /^Aide/ }).click();
  const dialog = m.frame.getByRole('dialog');
  check(
    await until(async () => (await dialog.getAttribute('data-glass')) === 'frost'),
    'draw: the help window is frost too',
  );
  await dialog.getByRole('button', { name: 'Fermer' }).first().click(); // Escape would reach the panel and close it
  await until(async () => (await dialog.count()) === 0);
  await app.getByRole('button', { name: /\(B\)$/ }).click();
  await contrastOverWhite(m, 'frost');

  await toHome(m);
  await m.frame.locator('.app-pane[data-app="draw"] .dw-home').waitFor();
  const again = await blank(m);
  check(
    (await pane(m.frame).locator('.draw-editor').getAttribute('data-glass')) === 'frost',
    'draw: the choice is kept on the device — still frost when Dessin opens again',
  );
  await again.getByRole('button', { name: /^Interface givrée/ }).click();
  check(
    await until(async () => (await again.locator('.draw-editor').getAttribute('data-glass')) === 'dark'),
    'draw: the button turns it back to dark',
  );
  await toHome(m);
}
