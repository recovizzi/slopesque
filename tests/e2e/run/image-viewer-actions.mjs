// The image viewer's actions (openspec: add-image-viewer), Hugo (B) looking at Léa's picture (1200 × 800): quarter
// turns cumulate (four ⟳: 360°, the computed transform never going back across the full turn), « Remettre droit » the
// shortest way; a corner dragged turns it freely and, pulled outward, zooms it; « Copier l'image » after a quarter turn
// and a free one puts a PNG turned by that very angle in the clipboard (the box of the turned picture, read back by
// the page, permission granted); « Télécharger » gives the original as PNG and as WebP (never turned), named
// slopesque-lea-<date of the message>.<ext>; a reply from the viewer (zoom kept, the field emptied, a Toast) reaches
// Léa quoting the picture; a single emoji is a reaction, the same one again a reply; Léa takes another picture off
// while Hugo looks at it: his viewer closes and a Toast says why.
import fs from 'node:fs';
import { check, shot, until } from '../lib.mjs';
import { chooseFile, png, say } from './helpers.mjs';
import { closed, open } from './image-viewer.mjs';
import { fieldValue } from '../field.mjs';

const angle = frame => frame.locator('.viewer-pic').evaluate(e => Number(e.style.getPropertyValue('--a')));
/** The picture's turn finished (its transition run: the computed transform still for two frames). */
const settledTurn = frame =>
  until(() =>
    frame.locator('.viewer-pic').evaluate(
      e =>
        new Promise(done => {
          const t = getComputedStyle(e).transform;
          requestAnimationFrame(() => requestAnimationFrame(() => done(getComputedStyle(e).transform === t)));
        }),
    ),
  );
const scale = frame => frame.locator('.viewer-pic').evaluate(e => Number(e.style.getPropertyValue('--s')));
const button = (frame, name) => frame.locator('.lightbox').getByRole('button', { name, exact: true });
const toastSays = (frame, text) =>
  until(async () => (await frame.locator('.toast-text', { hasText: text }).count()) > 0, 8000);
/** A PNG's width and height (its IHDR). */
const pngSize = buf => (buf.subarray(1, 4).toString() === 'PNG' ? [buf.readUInt32BE(16), buf.readUInt32BE(20)] : null);

export async function viewerActions({ B, a, b, msg, id }) {
  await open(b, msg);
  // ---- rotation: quarter turns cumulate (no spin back across a full turn), upright the shortest way
  const right = () => button(b.frame, 'Tourner de 90° à droite').click();
  await right();
  check(await until(async () => (await angle(b.frame)) === 90), 'viewer: ⟳ turns it a quarter right');
  await button(b.frame, 'Tourner de 90° à gauche').click();
  await button(b.frame, 'Tourner de 90° à gauche').click();
  check(await until(async () => (await angle(b.frame)) === -90), 'viewer: ⟲ turns it left (−90°)');
  await button(b.frame, 'Remettre droit').click();
  check(await until(async () => (await angle(b.frame)) === 0), 'viewer: « Remettre droit » puts it upright');
  for (let i = 0; i < 3; i++) await right();
  await until(async () => (await angle(b.frame)) === 270);
  await settledTurn(b.frame);
  // the fourth: the computed transform read while it turns — always between 270° and 360°, never back through 180°
  await right();
  const seen = await b.frame.locator('.viewer-pic').evaluate(
    e =>
      new Promise(done => {
        const out = [],
          t0 = performance.now();
        const tick = () => {
          const m = new DOMMatrix(getComputedStyle(e).transform);
          out.push(((((Math.atan2(m.b, m.a) * 180) / Math.PI) % 360) + 360) % 360);
          if (performance.now() - t0 < 400) requestAnimationFrame(tick);
          else done(out);
        };
        tick();
      }),
  );
  const between = seen.every(d => d >= 269.5 || d <= 0.5);
  check(
    (await angle(b.frame)) === 360 && between && seen.some(d => d > 275 && d < 355),
    `viewer: a fourth ⟳ goes from 270° to 360° turning right, no spin back (${seen.length} frames, ${Math.min(...seen.filter(d => d > 1)).toFixed(0)}° → ${Math.max(...seen).toFixed(0)}°)`,
  );
  await button(b.frame, 'Remettre droit').click();
  check(
    await until(async () => (await angle(b.frame)) === 360),
    'viewer: upright from 360°: stays at 360° (the shortest way)',
  );
  await right();
  await until(async () => (await angle(b.frame)) === 450);
  await settledTurn(b.frame);

  // ---- a corner dragged round and outward: it turns and zooms; back inward, never below the rest size
  const pic = b.frame.locator('.viewer-pic');
  await pic.hover();
  const handle = b.frame.locator('.viewer-handle.se');
  await until(async () => (await handle.evaluate(h => getComputedStyle(h).opacity)) === '1');
  const h = await handle.boundingBox(),
    c = await pic.boundingBox();
  const hx = h.x + h.width / 2,
    hy = h.y + h.height / 2,
    cx = c.x + c.width / 2,
    cy = c.y + c.height / 2;
  await b.page.mouse.move(hx, hy);
  await b.page.mouse.down();
  // 30° further round the centre, 1.3 times as far
  const turnTo = (deg, k) => {
    const a0 = Math.atan2(hy - cy, hx - cx) + (deg * Math.PI) / 180,
      r = Math.hypot(hx - cx, hy - cy) * k;
    return [cx + r * Math.cos(a0), cy + r * Math.sin(a0)];
  };
  await b.page.mouse.move(...turnTo(30, 1.3), { steps: 10 });
  const outward = { a: await angle(b.frame), s: await scale(b.frame) };
  await b.page.mouse.move(...turnTo(30, 0.6), { steps: 6 });
  const inward = await scale(b.frame);
  await b.page.mouse.move(...turnTo(30, 1.3), { steps: 6 });
  await b.page.mouse.up();
  const free = await angle(b.frame);
  check(
    Math.abs(outward.a - 480) < 3 && Math.abs(outward.s - 1.3) < 0.08 && inward === 1,
    `viewer: a corner dragged 30° round and outward turns it (${outward.a.toFixed(1)}°) and zooms it (×${outward.s.toFixed(2)}); inward, never below the rest size (×${inward})`,
  );
  await shot(b.page, '02z-viewer-turned-dark');

  // ---- copy: a PNG turned by the angle shown (any angle: the box of the turned picture, its corners transparent)
  await b.page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await button(b.frame, "Copier l'image").click();
  check(await toastSays(b.frame, 'Image copiée'), 'viewer: « Copier l’image » — a Toast « Image copiée »');
  const copied = await b.page.evaluate(async () => {
    const items = await navigator.clipboard.read();
    const blob = await items[0].getType('image/png');
    const bmp = await createImageBitmap(blob);
    const g = new OffscreenCanvas(bmp.width, bmp.height).getContext('2d');
    g.drawImage(bmp, 0, 0);
    return [blob.type, bmp.width, bmp.height, g.getImageData(0, 0, 1, 1).data[3]];
  });
  const rad = (free * Math.PI) / 180,
    co = Math.abs(Math.cos(rad)),
    si = Math.abs(Math.sin(rad));
  const want = [Math.ceil(1200 * co + 800 * si), Math.ceil(1200 * si + 800 * co)];
  check(
    copied[0] === 'image/png' &&
      Math.abs(copied[1] - want[0]) <= 1 &&
      Math.abs(copied[2] - want[1]) <= 1 &&
      copied[3] === 0,
    `viewer: the clipboard holds the picture turned by ${free.toFixed(1)}° (${copied[1]} × ${copied[2]}, ${want.join(' × ')} expected, a transparent corner)`,
  );
  await button(b.frame, 'Remettre droit').click();

  // ---- download: the server's file (GET /media/:id/download, update-image-formats), named by the panel
  // (slopesque-lea-<the message's date and time>; the server's own name stays a direct link's) — the large version
  // (not turned), as PNG and as WebP
  const hhmm = (await b.frame.locator('.viewer-info time').textContent()).replace(':', ''); // the message's time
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
        /^attachment; filename="slopesque-[0-9a-f-]{36}\.(png|webp)"$/.test(served) &&
        new RegExp(`^slopesque-lea-\\d{4}-\\d{2}-\\d{2}-${hhmm}\\.${as}$`).test(name) &&
        (as === 'png' ? size?.[0] === 1200 && size?.[1] === 800 : data.subarray(8, 12).toString() === 'WEBP'),
      `viewer: « Télécharger » → « ${label} » gives the server's file named ${name}, the large version${size ? ` (${size.join(' × ')})` : ''}`,
    );
  }
  await button(b.frame, 'Remettre droit').click();

  // ---- a reply from the viewer (zoomed: the zoom stays), then a single emoji: a reaction
  await b.frame.locator('.viewer-pic').focus();
  await b.page.keyboard.press('+');
  await until(async () => (await scale(b.frame)) > 1);
  const field = b.frame.locator('[data-name="viewer-reply"]');
  await field.fill('magnifique');
  await field.press('Enter');
  check(await toastSays(b.frame, 'Réponse envoyée'), 'viewer: a reply sent — a Toast « Réponse envoyée »');
  check(
    (await b.frame.locator('.lightbox.viewer').count()) === 1 &&
      (await fieldValue(field)) === '' &&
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
  // ---- the same emoji again (already given): a reply quoting the picture
  await field.fill('😍');
  await field.press('Enter');
  check(await toastSays(b.frame, 'Réponse envoyée'), 'viewer: the same emoji again — a Toast « Réponse envoyée »');
  const again = a.frame.locator('.msg.is-reply', { hasText: '😍' }).last();
  check(
    await until(async () => (await again.count()) === 1 && /📷/.test((await again.textContent()) ?? ''), 8000),
    'viewer: an emoji already given goes as a reply quoting the picture, at Léa',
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
  await a.frame.locator('[data-name="text"]').press('Enter');
  check(
    (await closed(b)) && (await toastSays(b.frame, "L'image que tu regardais vient d'être retirée")),
    'viewer: the picture taken off by Léa — Hugo’s viewer closes, a Toast says it is no longer there',
  );
  await shot(b.page, '02z-viewer-removed-dark');
  void B;
}
