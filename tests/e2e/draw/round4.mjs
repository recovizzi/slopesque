// The retours of 2026-12-06, round 4 (openspec add-draw-motion M15, décisions 15 to 21): the layers panel folded on
// its title and kept folded for the next project (none of it at 360 px: the pill), the scope at the top of the strip's
// « ⋯ » with its badge, a new layer visible on the scope, the strip at the keyboard (←, →, Début, Fin, Maj+←), copying
// and pasting layers (the copy event's marker, Ctrl+C · Ctrl+V, « Copier » · « Coller », one Annuler, an image pasted
// afterwards still an image), « Enchaîner » on an evolution (10 more frames, the steps Début | 2 | Fin).
import { check, shot, until } from '../lib.mjs';
import { scopeTo } from './animation.mjs';
import { evolvedRectangle } from './motion.mjs';
import { blank, boardArea, centre, drag, layerNames, openApp, pane, tool, toHome } from './setup.mjs';

const strip = app => app.getByRole('region', { name: 'Frise des images' });
const counter = app =>
  strip(app)
    .locator('.draw-strip-count')
    .innerText()
    .then(t => t.replace(/\s+/g, ' ').trim());
const layers = app => app.getByRole('region', { name: 'Calques' });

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

/** An animation of 5 frames (« Page vide », Animation, « Dupliquer » four times). */
export async function fiveFrames(p) {
  const f = p.frame,
    app = pane(f);
  await app.getByRole('button', { name: /^Page vide/ }).click();
  await f.getByRole('dialog').getByRole('switch', { name: 'Animation' }).click();
  await f.getByRole('dialog').getByRole('button', { name: 'Créer', exact: true }).click();
  await strip(app).waitFor({ timeout: 15000 });
  await p.page.waitForTimeout(500);
  for (let i = 0; i < 4; i++) {
    await strip(app).getByRole('button', { name: 'Actions sur les images' }).click();
    await f.getByRole('menuitem', { name: /^Dupliquer/ }).click();
    await p.page.waitForTimeout(150);
  }
  await until(async () => (await counter(app)).endsWith('/ 5'));
  return app;
}

export async function scopeAndKeys(p) {
  const app = await fiveFrames(p);
  const cell = n => strip(app).locator(`.draw-frame[aria-label^="Image ${n},"]`);
  const badge = strip(app).getByRole('note', { name: /^Portée/ });
  check((await badge.count()) === 0, 'draw: scope « Sélection » (the default) — no badge');
  await cell(3).click();
  await scopeTo(p, app, 'Image');
  check(
    await until(async () => (await badge.getAttribute('aria-label')) === 'Portée : Image'),
    'draw: « Appliquer à : Image » chosen in the strip’s « ⋯ » — the badge says it',
  );
  await shot(p.page, '80b-draw-scope-badge');
  await rectangle(p, app);
  const row = app.locator('.draw-layer').first();
  const ends = async () =>
    [
      await row.getByRole('button', { name: /^Première image du calque/ }).getAttribute('aria-label'),
      await row.getByRole('button', { name: /^Dernière image du calque/ }).getAttribute('aria-label'),
    ].map(t => t?.split(': ')[1]);
  check(
    await until(async () => (await ends()).join('-') === '3-3'),
    `draw: a rectangle drawn with the scope « Image » is visible on frame 3 only (${(await ends()).join(' → ')})`,
  );
  await scopeTo(p, app, 'Sélection');
  check(await until(async () => (await badge.count()) === 0), 'draw: back to « Sélection » — the badge is gone');

  // the strip at the keyboard: the focus on the current frame, ← → Début Fin, Maj+← extends the selection
  const before = await layerNames(app);
  await cell(3).click();
  await p.page.keyboard.press('ArrowRight');
  check(
    await until(async () => (await counter(app)) === '4 / 5'),
    `draw: → in the strip — frame 4 (${await counter(app)})`,
  );
  const ring = await strip(app)
    .locator('.draw-frame:focus-visible')
    .evaluate(el => getComputedStyle(el).outlineStyle)
    .catch(() => 'none');
  check(ring === 'solid', `draw: the focused frame has its ring (${ring})`);
  await p.page.keyboard.press('Home');
  check(await until(async () => (await counter(app)) === '1 / 5'), `draw: Début — frame 1 (${await counter(app)})`);
  await p.page.keyboard.press('End');
  check(await until(async () => (await counter(app)) === '5 / 5'), `draw: Fin — frame 5 (${await counter(app)})`);
  await p.page.keyboard.press('Shift+ArrowLeft');
  const info = () => strip(app).locator('.draw-strip-info b').innerText();
  check(
    await until(async () => (await info()).includes('4') && (await info()).includes('5')),
    `draw: Maj+← — the selection runs 4 → 5 (${await info()})`,
  );
  check(
    (await ends()).join('-') === '3-3' && (await layerNames(app)).join() === before.join(),
    `draw: the arrows in the strip changed no layer (${(await layerNames(app)).join(', ')})`,
  );
  await shot(p.page, '80c-draw-strip-keys');
  await toHome(p);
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

export async function chain(p) {
  const { app, banner } = await evolvedRectangle(p);
  await banner.getByRole('button', { name: 'Enchaîner une évolution depuis la Fin' }).click();
  const dialog = p.frame.getByRole('dialog', { name: 'Enchaîner une évolution' });
  const count = dialog.getByRole('textbox', { name: 'Longueur du passage' });
  check(
    (await count.inputValue()) === '9',
    `draw: « Enchaîner » proposes the passage before’s 9 frames (${await count.inputValue()})`,
  );
  await count.fill('10');
  check(
    (await dialog.innerText()).includes('10 images ajoutées à la fin de la frise'),
    'draw: …10 frames: the window says they are added at the end of the strip',
  );
  await shot(p.page, '80e-draw-chain-window');
  await dialog.getByRole('button', { name: 'Enchaîner', exact: true }).click();
  const steps = () => banner.getByRole('group', { name: 'Étapes' }).getByRole('button').allInnerTexts();
  check(
    await until(async () => (await counter(app)) === '20 / 20' && (await steps()).length === 3),
    `draw: chained — 20 frames, the editor on the new Fin, the steps ${(await steps()).join(' | ')} (${await counter(app)})`,
  );
  await p.page.keyboard.press('Control+z');
  check(
    await until(async () => (await counter(app)).endsWith('/ 10') && (await steps()).length === 2),
    `draw: one Annuler takes the whole passage back (${await counter(app)})`,
  );
  await toHome(p);
}
