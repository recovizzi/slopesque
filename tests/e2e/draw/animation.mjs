// The animation (tasks 4.11): an animation from nothing (the « Animation » switch, « Dupliquer », the onion skin,
// Entrée plays, « , » and « . » step), a GIF of 14 frames from the home (a range with Maj, a text visible on it, its span
// bar, « Mixer dans l’animation »), then sent to the chat and read animated by Hugo, downloaded as a GIF (dithered by
// default), an animated WebP and an APNG — their bytes read (frames, durations, loop) and decoded frame by frame in the
// browser —, and its current frame as a still WebP.
import fs from 'node:fs';
import { check, shot, until } from '../lib.mjs';
import { decodeFrames, makeGif, parseApng, parseGif, parseWebp } from './files.mjs';
import { exportWindow, openExport, press, card } from './outputs.mjs';
import { boardArea, centre, fromFile, layerNames, pane, toHome, tool } from './setup.mjs';

const strip = app => app.getByRole('region', { name: 'Frise des images' });
const counter = app =>
  strip(app)
    .locator('.draw-strip-count')
    .innerText()
    .then(t => t.replace(/\s+/g, ' ').trim());
const total = async app => Number((await counter(app)).split('/')[1]);
const at = async app => Number((await counter(app)).split('/')[0]);

/** The scope chosen at the top of the strip's « ⋯ » (« Appliquer à »), the menu closed again. */
export async function scopeTo(p, app, name) {
  await strip(app).getByRole('button', { name: 'Actions sur les images' }).click();
  await p.frame.getByRole('group', { name: 'Appliquer à' }).getByRole('menuitemradio', { name, exact: true }).click();
  await strip(app).getByRole('button', { name: 'Actions sur les images' }).click(); // closes it
}

/** One of the strip's « ⋯ » entries (the label starts with `item`). */
async function stripAction(p, app, item) {
  await strip(app).getByRole('button', { name: 'Actions sur les images' }).click();
  await p.frame.getByRole('menuitem', { name: new RegExp(`^${item}`) }).click();
}

export async function fromScratch(p) {
  const f = p.frame,
    app = pane(f);
  await app.getByRole('button', { name: /^Page vide/ }).click();
  const dialog = f.getByRole('dialog');
  await dialog.getByRole('switch', { name: 'Animation' }).click();
  await dialog.getByRole('button', { name: 'Créer', exact: true }).click();
  await strip(app).waitFor({ timeout: 15000 });
  await p.page.waitForTimeout(500);
  check(
    (await counter(app)) === '1 / 1',
    `draw: Animation on from the start — the strip shows 1 frame (${await counter(app)})`,
  );
  for (let i = 0; i < 3; i++) await stripAction(p, app, 'Dupliquer');
  check(
    await until(async () => (await total(app)) === 4),
    `draw: « Dupliquer » three times — ${await counter(app)}, four frames`,
  );
  const onion = strip(app).getByRole('button', { name: 'Pelure d’oignon' });
  await onion.click();
  check(
    await until(async () => (await onion.getAttribute('aria-pressed')) === 'true'),
    'draw: « Pelure d’oignon » is on',
  );
  await onion.click();
  check(await until(async () => (await onion.getAttribute('aria-pressed')) === 'false'), 'draw: and off again');

  // the editor has the focus: Entrée plays, « , » and « . » step
  const c = await centre(boardArea(app));
  await p.page.mouse.click(c.x, c.y);
  await p.page.keyboard.press('Home').catch(() => {});
  const start = await at(app);
  await p.page.keyboard.press('.');
  check(
    await until(async () => (await at(app)) === (start % 4) + 1 || (await at(app)) !== start),
    `draw: « . » goes to the next frame (${start} → ${await at(app)})`,
  );
  const now = await at(app);
  await p.page.keyboard.press(',');
  check(await until(async () => (await at(app)) !== now), `draw: « , » goes back (${now} → ${await at(app)})`);
  await p.page.keyboard.press('Enter');
  const seen = new Set();
  await until(async () => (seen.add(await at(app)), seen.size >= 3), 6000);
  check(
    seen.size >= 3 && (await strip(app).getByRole('button', { name: 'Pause (Entrée)' }).count()) === 1,
    `draw: Entrée plays — the counter moves through ${[...seen].join(', ')}`,
  );
  await p.page.keyboard.press('Enter');
  await p.page.waitForTimeout(400);
  const stopped = await at(app);
  await p.page.waitForTimeout(700);
  check(
    (await at(app)) === stopped && (await strip(app).getByRole('button', { name: 'Lire (Entrée)' }).count()) === 1,
    'draw: Entrée again stops it',
  );
  await shot(p.page, '77a-draw-anim-scratch');
  await toHome(p);
}

/** The project of a 14-frame GIF chosen on the home: the strip, a range, a text visible on it, mixed in. */
export async function gifRange(p) {
  const f = p.frame;
  const app = await fromFile(p, { name: 'marche.gif', mimeType: 'image/gif', buffer: makeGif(14) });
  await until(async () => (await strip(app).count()) === 1, 15000);
  check(
    await until(async () => (await total(app)) === 14),
    `draw: a GIF of 14 frames chosen on the home — an animation of ${await total(app)} frames`,
  );
  const cell = n => strip(app).locator(`.draw-frame[aria-label^="Image ${n},"]`);
  await cell(8).scrollIntoViewIfNeeded();
  await cell(8).click();
  await cell(10).scrollIntoViewIfNeeded();
  await p.page.keyboard.down('Shift');
  await cell(10).click();
  await p.page.keyboard.up('Shift');
  check(
    await until(
      async () =>
        (await strip(app).locator('.draw-strip-info b').innerText()).includes('8') &&
        (await strip(app).locator('.draw-strip-info b').innerText()).includes('10'),
    ),
    `draw: Maj + click selects a range (${await strip(app).locator('.draw-strip-info b').innerText()})`,
  );

  // a text written on the range: visible on the selection only (a new layer follows the scope)
  const c = await centre(boardArea(app));
  await tool(app, 'Texte').click();
  await p.page.mouse.click(c.x - 40, c.y);
  await until(() => f.evaluate(() => document.activeElement?.tagName === 'TEXTAREA'), 5000);
  await p.page.keyboard.type('Hop');
  await p.page.keyboard.press('Escape');
  const text = app.locator('.draw-layer', { hasText: 'Texte' }).first();
  check(await until(async () => (await text.count()) === 1), 'draw: a text layer written on the GIF');
  const span = text.locator('.draw-span');
  const ends = async () => [
    await span.getByRole('button', { name: /^Première image du calque/ }).getAttribute('aria-label'),
    await span.getByRole('button', { name: /^Dernière image du calque/ }).getAttribute('aria-label'),
  ];
  check(
    await until(async () => (await ends())[0]?.endsWith(': 8') && (await ends())[1]?.endsWith(': 10')),
    `draw: a new layer is visible on the scope — the span bar runs from 8 to 10 (${(await ends()).join(' / ')})`,
  );
  await text.getByRole('button', { name: 'Actions du calque' }).click();
  check(
    (await f.getByRole('menuitemradio', { name: 'Visible sur les images 8 → 10' }).getAttribute('aria-checked')) ===
      'true',
    'draw: its « ⋯ » says « Visible sur les images 8 → 10 », checked',
  );
  await text.getByRole('button', { name: 'Actions du calque' }).click(); // closes it
  await shot(p.page, '77b-draw-anim-span');
  const before = (await layerNames(app)).length;
  await text.getByRole('button', { name: 'Actions du calque' }).click();
  await f.getByRole('menuitem', { name: /^Mixer dans l’animation/ }).click();
  check(
    await until(
      async () =>
        (await layerNames(app)).length === before - 1 &&
        (await app.locator('.draw-layer', { hasText: 'Texte' }).count()) === 0,
    ),
    'draw: « Mixer dans l’animation » — the text layer is gone from the list, mixed into the frames',
  );

  // the scope: « Image », a duration on the current frame only, then « Aussi sur : toutes » reaches the others
  await scopeTo(p, app, 'Image');
  await strip(app).getByRole('button', { name: 'Actions sur les images' }).click();
  await f.getByRole('menuitem', { name: /^Durée/ }).click();
  await f.getByRole('dialog').getByRole('textbox').fill('250');
  await f.getByRole('dialog').getByRole('button', { name: 'Appliquer' }).click();
  const chip = strip(app).getByRole('group', { name: 'Aussi sur' });
  check(
    await until(async () => (await chip.count()) === 1),
    'draw: « Aussi sur » is offered after a duration on one frame',
  );
  await chip.getByRole('button', { name: 'toutes' }).click();
  check(
    await until(async () => (await strip(app).locator('.draw-frame-ms').allInnerTexts()).every(t => t === '250')),
    'draw: « Aussi sur : toutes » gives the same duration to every frame',
  );
  // back to 100 ms on every frame (the outputs below read them), « Toutes » then « Sélection » again
  await scopeTo(p, app, 'Toutes');
  await strip(app).getByRole('button', { name: 'Actions sur les images' }).click();
  await f.getByRole('menuitem', { name: /^Durée/ }).click();
  await f.getByRole('dialog').getByRole('textbox').fill('100');
  await f.getByRole('dialog').getByRole('button', { name: 'Appliquer' }).click();
  check(
    await until(async () => (await strip(app).locator('.draw-frame-ms').allInnerTexts()).every(t => t === '100')),
    'draw: scope « Toutes » — « Durée… » reaches every frame at once',
  );
  await scopeTo(p, app, 'Sélection');
  return app;
}

/** The animation sent to the chat (Hugo reads it animated), then downloaded as a GIF and as an animated WebP. */
export async function animatedOutputs(p, h) {
  const f = p.frame;
  await openExport(p);
  const win = exportWindow(f);
  const hugo = h.frame.locator('.msg .msg-open > img');
  const before = await hugo.count();
  await press(p, 'Envoyer dans le chat', 'Envoyer');
  check(
    await until(async () => (await hugo.count()) === before + 1, 20000),
    'draw: « Envoyer » — Hugo gets the animation in the chat',
  );
  const src = await hugo.last().getAttribute('src');
  const bytes = await h.frame.evaluate(async url => [...new Uint8Array(await (await fetch(url)).arrayBuffer())], src);
  const sent = parseWebp(Buffer.from(bytes)) ?? parseGif(Buffer.from(bytes));
  check(
    sent && (sent.animated || sent.frames > 1) && sent.frames >= 2,
    `draw: the server keeps it animated — the picture Hugo reads has ${sent?.frames} frames`,
  );
  const download = async format => {
    const out = card(f, 'Télécharger');
    await out.getByRole('group', { name: 'Format' }).getByRole('button', { name: format, exact: true }).click();
    const button = out.getByRole('button', { name: 'Télécharger', exact: true });
    await until(() => button.isEnabled(), 30000);
    const done = p.page.waitForEvent('download', { timeout: 60000 });
    await button.click();
    const d = await done;
    return { name: d.suggestedFilename(), bytes: fs.readFileSync(await d.path()) };
  };
  const all100 = durations => durations.length === 14 && durations.every(ms => ms === 100);
  /** Decoded by the panel's browser: 14 frames of 100 ms, looping forever, the picture changing from frame to frame. */
  const plays = async (bytes, type, what) => {
    const got = await decodeFrames(f, bytes, type);
    check(
      got.frames === 14 && got.animated && got.forever && all100(got.durations) && got.changes >= 10,
      `draw: « Télécharger », ${what} — the browser decodes ${got.frames} frames of ${[...new Set(got.durations)]} ms, ${got.changes} changes, looping ${got.forever ? 'forever' : 'not forever'}`,
    );
  };
  const out = card(f, 'Télécharger');
  await out.getByRole('group', { name: 'Format' }).getByRole('button', { name: 'GIF', exact: true }).click();
  check(
    (await out.getByRole('switch', { name: 'Tramage' }).getAttribute('aria-checked')) === 'true',
    'draw: « Télécharger », GIF — « Tramage » is on by default',
  );
  const gif = await download('GIF');
  check(
    gif.name.endsWith('.gif') && parseGif(gif.bytes)?.frames === 14,
    `draw: « Télécharger », GIF — ${gif.name}, ${parseGif(gif.bytes)?.frames} frames of 14`,
  );
  await plays(gif.bytes, 'image/gif', 'GIF');
  const webp = await download('WebP animé');
  const w = parseWebp(webp.bytes);
  check(
    webp.name.endsWith('.webp') && w?.animated && w.frames === 14 && all100(w.durations) && w.loop === 0,
    `draw: « Télécharger », WebP animé — ${webp.name}: VP8X animated ${w?.animated}, ${w?.frames} ANMF of 14, ${[...new Set(w?.durations)]} ms, loop ${w?.loop}`,
  );
  await plays(webp.bytes, 'image/webp', 'WebP animé');
  const apng = await download('APNG');
  const a = parseApng(apng.bytes);
  check(
    apng.name.endsWith('.png') && a?.frames === 14 && a.plays === 0 && all100(a.durations) && a.seqOk && a.crcOk,
    `draw: « Télécharger », APNG — ${apng.name}: acTL ${a?.frames} frames, plays ${a?.plays}, ${[...new Set(a?.durations)]} ms, sequence ${a?.seqOk}, CRCs ${a?.crcOk}`,
  );
  await plays(apng.bytes, 'image/png', 'APNG');
  const still = await download(`WebP (image ${await at(pane(f))})`).catch(() => null);
  check(
    still?.name.endsWith('.webp') && parseWebp(still.bytes)?.animated === false,
    `draw: « Télécharger », the current frame as a still WebP — ${still?.name}`,
  );
  const stillPng = await download(`PNG (image ${await at(pane(f))})`).catch(() => null);
  const isPng = !!stillPng && stillPng.bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a';
  check(
    isPng && stillPng.name.endsWith('.png') && parseApng(stillPng.bytes)?.frames === 0,
    `draw: « Télécharger », the current frame as a still PNG — ${stillPng?.name}, not animated`,
  );
  await shot(p.page, '77c-draw-anim-export');
  await win.getByRole('button', { name: 'Fermer', exact: true }).click();
  await win.waitFor({ state: 'detached' });
  await toHome(p);
}
