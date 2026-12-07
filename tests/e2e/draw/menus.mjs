// Dessin, the strip and its menus: the play icon centred in its button, the « Plus d'outils » menu whole and on top
// of the strip (wide, 360 px, a low panel).
import { check, shot, until } from '../lib.mjs';
import { animatedProject, openApp, strip, toHome } from './setup.mjs';

/** The icon of a button centred in it, to a pixel. */
async function centred(button, icon = 'svg') {
  const b = await button.boundingBox(),
    i = await button.locator(icon).first().boundingBox();
  return Math.max(
    Math.abs(b.x + b.width / 2 - (i.x + i.width / 2)),
    Math.abs(b.y + b.height / 2 - (i.y + i.height / 2)),
  );
}

/** « Plus d'outils » opened: its box inside the editor, and the element at its middle (and bottom) a part of it. */
async function moreToolsMenu(p, app, name) {
  const f = p.frame;
  await app.getByRole('button', { name: 'Plus d’outils' }).click();
  const menu = f.getByRole('menu', { name: 'Plus d’outils' });
  await menu.waitFor();
  await p.page.waitForTimeout(250);
  const m = await menu.boundingBox(),
    e = await app.locator('.draw-editor').boundingBox();
  const inside = m.x >= e.x && m.y >= e.y && m.x + m.width <= e.x + e.width && m.y + m.height <= e.y + e.height;
  const onTop = await menu.evaluate(el => {
    const r = el.getBoundingClientRect();
    return [0.1, 0.5, 0.9].every(k => {
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height * k);
      return hit && el.contains(hit);
    });
  });
  check(
    inside && onTop,
    `draw: ${name} — « Plus d’outils » whole inside the editor and above the strip, the colours and the options`,
  );
  await shot(p.page, `77-draw-more-${name.split(' ')[0]}`);
  await menu.getByRole('menuitemradio', { name: /^Pipette/ }).click(); // reachable: it can be chosen
  check(
    await until(
      async () =>
        (await app
          .getByRole('toolbar', { name: 'Outils' })
          .getByRole('button', { name: /^Pipette/ })
          .count()) === 1,
    ),
    `draw: ${name} — an entry of the menu (Pipette) can be chosen: its tool joins the column`,
  );
}

export async function playAndMenus(m, P) {
  const app = await animatedProject(m);
  const play = strip(app).getByRole('button', { name: /^Lire/ });
  const off = await centred(play);
  check(off <= 1, `draw: the strip's play icon is centred in its button (off by ${off.toFixed(1)} px)`);
  for (const b of await app.locator('.icon-btn.round').all()) {
    if (!(await b.isVisible())) continue;
    const o = await centred(b);
    check(
      o <= 1,
      `draw: round button « ${await b.getAttribute('aria-label')} » has its icon centred (off by ${o.toFixed(1)} px)`,
    );
  }
  await moreToolsMenu(m, app, 'wide, with the strip');
  await toHome(m);
  for (const [w, h, name] of [
    [360, 620, '360 px, with the strip'],
    [780, 420, 'a low panel, with the strip'],
  ]) {
    const q = await P.open({ w, h });
    await openApp(q.frame);
    const a = await animatedProject(q);
    await moreToolsMenu(q, a, name);
    await toHome(q);
    await q.page.close();
  }
}
