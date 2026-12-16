// The glass's contrast in Dessin (add-book-app round r2, R2-02; openspec add-draw-motion « Ton du verre »): every text
// and icon of the editor's surfaces, measured (../contrast.mjs: 4.5:1 for a text, 3:1 for an icon, against what is
// composed behind it), in both tones of the interface and both themes of the app — the tools, the top bar, the colours
// and a tool's options, the layers and a hidden layer, a layer's « ⋯ », « Plus d'outils », the strip and its menu. The
// shots `R2-02-draw-<surface>-<tone>-app-<theme>-1000`.
import { check, shot, until } from '../lib.mjs';
import { lowContrast, sayLow, settled } from '../contrast.mjs';
import { scheme } from '../page.mjs';
import { animatedProject, boardArea, centre, dragBox, rows, tool, toHome } from './setup.mjs';

const toneOf = app => app.locator('.draw-editor').getAttribute('data-glass');

async function setTone(app, tone) {
  if ((await toneOf(app)) !== tone)
    await app.getByRole('button', { name: /^Interface (sombre|givrée) — passer/ }).click();
  return until(async () => (await toneOf(app)) === tone);
}

async function measured(m, selector, what, name) {
  const low = await lowContrast(m.frame, selector);
  check(low.length === 0, `draw glass contrast: ${what} (${low.length ? sayLow(low) : 'every text and icon'})`);
  await shot(m.page, name);
}

/** A menu opened by a click on `button`, measured, closed by the same button. */
async function menu(m, button, what, name) {
  await button.click();
  await m.frame.locator('.menu').first().waitFor({ timeout: 5000 });
  await measured(m, '.menu', what, name);
  await button.click();
  await until(async () => (await m.frame.locator('.menu').count()) === 0, 3000);
}

export async function glassContrast(m) {
  const app = await animatedProject(m);
  // two layers, the second hidden
  const c = await centre(boardArea(app));
  await tool(app, 'Formes').click();
  await dragBox(m, c, -80, -60, 0, 0);
  await dragBox(m, c, 10, 10, 90, 70);
  await until(async () => (await rows(app).count()) === 2);
  await rows(app).nth(1).getByRole('button', { name: 'Masquer' }).click();
  await tool(app, 'Pinceau').click(); // its options shown
  await m.page.mouse.move(5, 5);
  for (const colors of ['light', 'dark']) {
    await scheme(m, colors);
    for (const tone of ['dark', 'frost']) {
      check(await setTone(app, tone), `draw glass contrast: the interface ${tone}`);
      await settled(m.frame);
      const at = `${tone}-app-${colors}-1000`;
      const say = `${tone === 'dark' ? 'sombre' : 'givrée'}, app ${colors === 'dark' ? 'sombre' : 'claire'}`;
      await measured(m, '.draw-editor', `the editor, its layers, its strip (${say})`, `R2-02-draw-editor-${at}`);
      await menu(
        m,
        app.getByRole('button', { name: 'Plus d’outils' }),
        `« Plus d’outils » (${say})`,
        `R2-02-draw-tools-more-${at}`,
      );
      await menu(
        m,
        app.getByRole('button', { name: 'Actions du calque' }).first(),
        `a layer’s « ⋯ » (${say})`,
        `R2-02-draw-layer-menu-${at}`,
      );
      await menu(
        m,
        app.getByRole('button', { name: 'Actions sur les images' }).first(),
        `the strip’s menu (${say})`,
        `R2-02-draw-strip-menu-${at}`,
      );
    }
  }
  await scheme(m, 'light');
  await setTone(app, 'dark');
  await toHome(m);
}
