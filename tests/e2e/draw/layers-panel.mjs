// Dessin, the layers panel: folded on its title and kept folded for the next project (none of it at 360 px: the
// pill), and copying and pasting layers (the copy event's marker, Ctrl+C · Ctrl+V, « Copier » · « Coller », one
// Annuler, an image pasted afterwards still an image).
import { check, shot, until } from '../lib.mjs';
import { blank, boardArea, centre, drag, layerNames, layers, openApp, toHome, tool } from './setup.mjs';

/** A rectangle drawn around the board's centre (shifted by `dx`), the Sélection tool back. */
export async function rectangle(p, app, dx = 0) {
  const c = await centre(boardArea(app));
  await tool(app, 'Formes').click();
  await drag(p, [
    { x: c.x - 60 + dx, y: c.y - 30 },
    { x: c.x + dx, y: c.y + 30 },
  ]);
  await tool(app, 'Sélection').click();
}

export async function layersFold(m, P) {
  let app = await blank(m);
  await rectangle(m, app);
  await layers(app).getByRole('button', { name: 'Replier les calques' }).click();
  check(
    await until(
      async () =>
        (await layers(app).locator('.draw-layer').count()) === 0 && (await layers(app).innerText()).includes('Calques'),
    ),
    'draw: « Replier les calques » — the panel keeps its title and count, no row',
  );
  await shot(m.page, '80a-draw-layers-folded');
  await toHome(m);
  app = await blank(m);
  check(
    await until(async () => (await layers(app).getByRole('button', { name: 'Déplier les calques' }).count()) === 1),
    'draw: the next project opens with the layers folded (kept on the device)',
  );
  await layers(app).getByRole('button', { name: 'Déplier les calques' }).click();
  await rectangle(m, app);
  check(
    await until(async () => (await layers(app).locator('.draw-layer').count()) === 1),
    'draw: « Déplier les calques » — the rows are back',
  );
  await toHome(m);
  const q = await P.open({ w: 360, h: 620 });
  await openApp(q.frame);
  const a = await blank(q);
  check(
    (await a.getByRole('button', { name: /^Replier les calques|^Déplier les calques/ }).count()) === 0 &&
      (await a.locator('.draw-layers-pill').count()) === 1,
    'draw: at 360 px no fold button — the layers are the pill already',
  );
  await toHome(q);
  await q.page.close();
}

/** The editor's copy event (as Ctrl+C sends it): what it wrote into the clipboard. */
const copyEvent = f =>
  f.evaluate(() => {
    const data = new DataTransfer();
    const e = new ClipboardEvent('copy', { clipboardData: data, bubbles: true, cancelable: true });
    document.querySelector('.draw-editor').dispatchEvent(e);
    return {
      types: [...data.types],
      prevented: e.defaultPrevented,
      marker: data.getData('application/x-slopesque-layers'),
    };
  });

/** A paste event holding `marker` (the layers' marker), or a small PNG (an image copied elsewhere). */
const pasteEvent = (f, marker) =>
  f.evaluate(async marker => {
    const data = new DataTransfer();
    if (marker) data.setData('application/x-slopesque-layers', marker);
    else {
      const canvas = new OffscreenCanvas(40, 30);
      const g = canvas.getContext('2d');
      g.fillStyle = 'teal';
      g.fillRect(0, 0, 40, 30);
      const blob = await canvas.convertToBlob({ type: 'image/png' });
      data.items.add(new File([blob], 'carre.png', { type: 'image/png' }));
    }
    document
      .querySelector('.draw-editor')
      .dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
  }, marker);

export async function copyPaste(p) {
  const f = p.frame;
  const app = await blank(p);
  await rectangle(p, app);
  const copied = await copyEvent(f);
  check(
    copied.prevented && copied.types.join() === 'application/x-slopesque-layers' && copied.marker.length > 0,
    `draw: the copy event writes the layers’ marker and nothing else (${copied.types.join(', ')})`,
  );
  await pasteEvent(f, copied.marker);
  check(
    await until(async () => (await layerNames(app)).length === 2),
    `draw: a paste holding the marker pastes the layer (${(await layerNames(app)).join(', ')})`,
  );
  await p.page.keyboard.press('Control+z');
  check(await until(async () => (await layerNames(app)).length === 1), 'draw: one Annuler takes the copy back');
  await pasteEvent(f, null);
  check(
    (await until(async () => (await layerNames(app)).length === 2, 8000)) &&
      (await app.locator('.draw-layer', { hasText: 'Image' }).count()) === 1,
    `draw: an image pasted after (no marker) is still an image (${(await layerNames(app)).join(', ')})`,
  );
  // the keyboard: Ctrl+C on the chosen layer, Ctrl+V
  await app.locator('.draw-layer').last().locator('.draw-layer-pick').click();
  await app.locator('.draw-editor').focus();
  await p.page.keyboard.press('Control+c');
  await p.page.keyboard.press('Control+v');
  check(
    await until(async () => (await layerNames(app)).length === 3),
    `draw: Ctrl+C then Ctrl+V — one layer more (${(await layerNames(app)).join(', ')})`,
  );
  // the layer's « ⋯ »: « Copier », then « Coller »
  const first = app.locator('.draw-layer').first();
  await first.getByRole('button', { name: 'Actions du calque' }).click();
  await f.getByRole('menuitem', { name: /^Copier/ }).click();
  await first.getByRole('button', { name: 'Actions du calque' }).click();
  await f.getByRole('menuitem', { name: /^Coller/ }).click();
  check(
    await until(async () => (await layerNames(app)).length === 4),
    `draw: « Copier » then « Coller » in the layer’s « ⋯ » (${(await layerNames(app)).join(', ')})`,
  );
  await shot(p.page, '80d-draw-copy-paste');
  await toHome(p);
}
