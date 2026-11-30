// The image viewer's actions (openspec: add-image-viewer), Hugo (B) looking at Léa's picture (1200 × 800): a quarter
// turn and back upright, a corner dragged turns it freely; « Copier l'image » after a quarter turn and a free one puts
// a PNG turned a quarter (800 × 1200) in the clipboard (read back by the page, permission granted); « Télécharger »
// gives the original as PNG and as WebP (never turned); the info box unfolds on hover and pins on a click; a reply
// from the viewer (zoom kept, the field emptied, a Toast) reaches Léa quoting the picture; a single emoji is a reaction;
// Léa takes another picture off while Hugo looks at it: his viewer closes and a Toast says why.
import fs from 'node:fs';
import { check, shot, until } from '../lib.mjs';
import { chooseFile, png, say } from './helpers.mjs';
import { closed, open } from './image-viewer.mjs';

const angle = frame => frame.locator('.viewer-pic').evaluate(e => Number(e.style.getPropertyValue('--a')));
const scale = frame => frame.locator('.viewer-pic').evaluate(e => Number(e.style.getPropertyValue('--s')));
const button = (frame, name) => frame.locator('.lightbox').getByRole('button', { name, exact: true });
const toastSays = (frame, text) =>
  until(async () => (await frame.locator('.toast-text', { hasText: text }).count()) > 0, 8000);
/** A PNG's width and height (its IHDR). */
const pngSize = buf => (buf.subarray(1, 4).toString() === 'PNG' ? [buf.readUInt32BE(16), buf.readUInt32BE(20)] : null);

export async function viewerActions({ B, a, b, msg, id }) {
  await open(b, msg);
  // ---- rotation: a quarter turn, upright again; a corner dragged turns it freely
  await button(b.frame, 'Tourner de 90° à droite').click();
  check(await until(async () => (await angle(b.frame)) === 90), 'viewer: ⟳ turns it a quarter right');
  await button(b.frame, 'Tourner de 90° à gauche').click();
  await button(b.frame, 'Tourner de 90° à gauche').click();
  check(await until(async () => (await angle(b.frame)) === 270), 'viewer: ⟲ turns it left');
  await button(b.frame, 'Remettre droit').click();
  check(await until(async () => (await angle(b.frame)) === 0), 'viewer: « Remettre droit » puts it upright');
  await button(b.frame, 'Tourner de 90° à droite').click();
  await until(async () => (await angle(b.frame)) === 90);
  const pic = b.frame.locator('.viewer-pic');
  await pic.hover();
  const handle = b.frame.locator('.viewer-handle.se');
  await until(async () => (await handle.evaluate(h => getComputedStyle(h).opacity)) === '1');
  const h = await handle.boundingBox();
  await b.page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
  await b.page.mouse.down();
  await b.page.mouse.move(h.x + h.width / 2 - 40, h.y + h.height / 2 + 40, { steps: 8 });
  await b.page.mouse.up();
  const free = await angle(b.frame);
  check(free !== 90 && Math.abs(free - 90) < 60, `viewer: a corner dragged turns it freely (${free.toFixed(1)}°)`);
  await shot(b.page, '02z-viewer-turned-dark');

  // ---- copy: a PNG turned a quarter (the free angle and the zoom ignored), read back by the page
  await b.page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await button(b.frame, "Copier l'image").click();
  check(await toastSays(b.frame, 'Image copiée'), 'viewer: « Copier l’image » — a Toast « Image copiée »');
  const copied = await b.page.evaluate(async () => {
    const items = await navigator.clipboard.read();
    const blob = await items[0].getType('image/png');
    const bmp = await createImageBitmap(blob);
    return [blob.type, bmp.width, bmp.height];
  });
  check(
    copied[0] === 'image/png' && copied[1] === 800 && copied[2] === 1200,
    `viewer: the clipboard holds the picture as a PNG turned a quarter (${copied.join(' ')})`,
  );

  // ---- download: the server's file (GET /media/:id/download, update-image-formats) and its name, read cross-origin —
  // the large version (not turned), as PNG and as WebP
  for (const [label, as] of [
    ['PNG', 'png'],
    ['WebP (tel quel)', 'webp'],
  ]) {
    await button(b.frame, 'Télécharger').click();
    const [file, answer] = await Promise.all([
      b.page.waitForEvent('download', { timeout: 15000 }),
      b.page.waitForResponse(r => r.url().includes(`/download?as=${as}`), { timeout: 15000 }),
      b.frame.getByRole('menuitem', { name: label }).click(),
    ]);
    const name = file.suggestedFilename(),
      data = fs.readFileSync(await file.path());
    const size = as === 'png' ? pngSize(data) : null;
    const served = (await answer.headerValue('content-disposition')) ?? '';
    check(
      answer.status() === 200 &&
        served.includes(`filename="${name}"`) &&
        /^slopesque-[0-9a-f-]{36}\.(png|webp)$/.test(name) &&
        name.endsWith(`.${as}`) &&
        (as === 'png' ? size?.[0] === 1200 && size?.[1] === 800 : data.subarray(8, 12).toString() === 'WEBP'),
      `viewer: « Télécharger » → « ${label} » gives the server's ${name}, the large version${size ? ` (${size.join(' × ')})` : ''}`,
    );
  }
  await button(b.frame, 'Remettre droit').click();

  // ---- the info box: one line, unfolded on hover, pinned by a click
  // the pointer elsewhere in the panel (moved out of the panel's frame, it would stay « over » the box)
  const away = () => b.frame.locator('.viewer-reply').hover({ position: { x: 8, y: 8 } });
  const info = b.frame.locator('.viewer-info'),
    text = info.locator('.viewer-info-text');
  await away();
  check(
    (await info.locator('b').textContent()) === 'Léa' &&
      (await info.locator('time').count()) === 1 &&
      !(await text.isVisible()),
    'viewer: the info box — Léa · her time, folded on one line',
  );
  await info.hover();
  check(
    await until(async () => (await text.isVisible()) && (await text.textContent()) === 'la vue depuis le col'),
    'viewer: the info box unfolds on hover: the message’s text',
  );
  await info.click();
  await away();
  check(await text.isVisible(), 'viewer: a click pins it open');
  await shot(b.page, '02z-viewer-info-dark');
  await info.click();
  await away();
  check(await until(async () => !(await text.isVisible())), 'viewer: a click again folds it');

  // ---- a reply from the viewer (zoomed: the zoom stays), then a single emoji: a reaction
  await pic.focus();
  await b.page.keyboard.press('+');
  await until(async () => (await scale(b.frame)) > 1);
  const field = b.frame.locator('[name="viewer-reply"]');
  await field.fill('magnifique');
  await field.press('Enter');
  check(await toastSays(b.frame, 'Réponse envoyée'), 'viewer: a reply sent — a Toast « Réponse envoyée »');
  check(
    (await b.frame.locator('.lightbox.viewer').count()) === 1 &&
      (await field.inputValue()) === '' &&
      (await scale(b.frame)) > 1,
    'viewer: it stays open, its field emptied, the zoom kept',
  );
  await shot(b.page, '02z-viewer-reply-dark');
  const reply = a.frame.locator('.msg.is-reply', { hasText: 'magnifique' }).last();
  check(
    await until(
      async () =>
        (await reply.count()) === 1 &&
        /📷/.test((await reply.locator('.reply-quote').textContent()) ?? '') &&
        /la vue depuis le col/.test((await reply.locator('.reply-quote').textContent()) ?? ''),
      8000,
    ),
    'viewer: Léa sees Hugo’s reply quoting her picture',
  );
  await field.fill('😍');
  await field.press('Enter');
  check(await toastSays(b.frame, 'Réaction ajoutée'), 'viewer: a single emoji — a Toast « Réaction ajoutée »');
  const atA = a.frame.locator(`.msg[data-msg="${id}"]`);
  check(
    await until(async () => (await atA.locator('.reactions', { hasText: '😍' }).count()) === 1, 8000),
    'viewer: the emoji is a reaction to the picture’s message, at Léa',
  );
  check(
    (await a.frame.locator('.msg', { hasText: /^\s*Hugo\s*😍\s*$/ }).count()) === 0,
    'viewer: no message sent for it',
  );
  await b.page.keyboard.press('Escape'); // the field focused: Escape closes the viewer
  await closed(b);

  // ---- a picture taken off by its author while Hugo looks at it: closed, a Toast says why
  await chooseFile(a.frame, 'retiree.png', await png(a.frame, 640, 480, '#e63946'));
  await a.frame.getByRole('button', { name: /^Image/ }).click();
  await until(async () => (await a.frame.locator('.attach-bar img').count()) === 1);
  await say(a.frame, 'oups');
  const gone = b.frame.locator('.msg', { hasText: 'oups' }).last();
  await until(async () => (await gone.locator('img.msg-image').count()) === 1, 8000);
  await open(b, gone);
  const mine = a.frame.locator('.msg', { hasText: 'oups' }).last();
  await mine.locator('.msg-body').hover();
  await mine.locator('.react-bar .react-edit').click();
  await a.frame.locator('.edit-bar').getByRole('button', { name: "Retirer l'image" }).click();
  await a.frame.locator('[name="text"]').press('Enter');
  check(
    (await closed(b)) && (await toastSays(b.frame, "L'image que tu regardais vient d'être retirée")),
    'viewer: the picture taken off by Léa — Hugo’s viewer closes, a Toast says it is no longer there',
  );
  await shot(b.page, '02z-viewer-removed-dark');
  void B;
}
