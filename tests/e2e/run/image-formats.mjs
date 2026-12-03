// Picture formats (openspec: update-image-formats), Léa (A) sending, Hugo (B) seeing: a HEIC (no preview in Chrome:
// the panel says so, a file icon waits above the field) decoded by the server and shown to B; an SVG refused in the
// preview, its format named, nothing sent; a screenshot pasted in the field opens the same panel and goes as an image;
// a picture of 5000 px reduced by the panel to 4096 px in WebP before it is sent; an animated GIF, opened in B's
// viewer, offers « GIF » and downloads the server's GIF. Above 50 MB (decision 12): a BMP of 55 MB compressed by the
// panel to a WebP of its size, sent; a HEIC of 51 MB (nothing can lighten it) refused in the preview, its weight said. The fixtures (apps/server/test/fixtures): photo.heic, a
// drawing made with pillow-heif (libheif + x265), blink.gif made with sharp — no one's picture.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { check, shot, until } from '../lib.mjs';
import { png, say } from './helpers.mjs';
import { closed, open } from './image-viewer.mjs';
import { fieldValue } from '../field.mjs';

const FIXTURES = new URL('../../../apps/server/test/fixtures/', import.meta.url);
const fixture = name => fs.readFileSync(new URL(name, FIXTURES));
const panel = frame => frame.locator('.chat-panel.upload');

/** A file chosen in the chat's menu (« + » → Fichier), whatever the panel then says. */
async function pick(frame, name, mimeType, buffer) {
  await frame.locator('[aria-label="Fichier, sticker, GIF, emoji"]').click();
  const [chooser] = await Promise.all([
    frame.page().waitForEvent('filechooser'),
    frame.getByRole('menuitem', { name: 'Fichier' }).click(),
  ]);
  await chooser.setFiles({ name, mimeType, buffer });
  await panel(frame).waitFor();
}
/** A file written for the chooser (Playwright takes a buffer of 50 MB at most: a path above). */
async function pickPath(frame, file) {
  await frame.locator('[aria-label="Fichier, sticker, GIF, emoji"]').click();
  const [chooser] = await Promise.all([
    frame.page().waitForEvent('filechooser'),
    frame.getByRole('menuitem', { name: 'Fichier' }).click(),
  ]);
  await chooser.setFiles(file);
  await panel(frame).waitFor();
}
/** A 32-bit BMP of `side` × `side`, a gradient: uncompressed, so 55 MB at 3800 px without any encoder. */
function bmp(side) {
  const row = side * 4,
    b = Buffer.alloc(54 + row * side);
  b.write('BM', 0);
  b.writeUInt32LE(b.length, 2);
  b.writeUInt32LE(54, 10);
  b.writeUInt32LE(40, 14);
  b.writeInt32LE(side, 18);
  b.writeInt32LE(side, 22);
  b.writeUInt16LE(1, 26);
  b.writeUInt16LE(32, 28);
  b.writeUInt32LE(row * side, 34);
  for (let y = 0; y < side; y++)
    for (let x = 0; x < side; x++)
      b.writeUInt32LE(0xff000000 + ((x >> 4) << 16) + ((y >> 4) << 8) + 0x80, 54 + y * row + x * 4);
  return b;
}
/** The last message of B with this text, its picture loaded: its natural size. */
async function seen(b, text) {
  const msg = b.frame.locator('.msg', { hasText: text }).last();
  let size = null;
  await until(async () => {
    size = await msg
      .locator('img.msg-image')
      .evaluate(i => (i.complete && i.naturalWidth > 0 ? [i.naturalWidth, i.naturalHeight] : null))
      .catch(() => null);
    return !!size;
  }, 10000);
  return { msg, size };
}
/** A WebP's width and height (a lossy VP8 or an extended VP8X file), or null. */
function webpSize(b) {
  if (b.subarray(0, 4).toString() !== 'RIFF' || b.subarray(8, 12).toString() !== 'WEBP') return null;
  const chunk = b.subarray(12, 16).toString();
  if (chunk === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
  if (chunk === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
  return null;
}

export async function imageFormats({ a, b }) {
  // ---- a HEIC: no preview in the browser, sent as it is, decoded by the server
  await pick(a.frame, 'IMG_0042.HEIC', 'image/heic', fixture('photo.heic'));
  check(
    await until(async () => (await panel(a.frame).textContent()).includes("Pas d'aperçu dans le navigateur")),
    'formats: a HEIC — no preview in Chrome, the panel says the server will convert it',
  );
  await shot(a.page, '05h-heic-no-preview');
  await a.frame.getByRole('button', { name: /^Image/ }).click();
  check(
    await until(
      async () =>
        (await a.frame.locator('.attach-bar .attach-thumb').count()) === 1 &&
        (await a.frame.locator('.attach-bar img').count()) === 0,
    ),
    'formats: the HEIC waits above the field (a file icon)',
  );
  await say(a.frame, 'photo de mon iPhone');
  const heic = await seen(b, 'photo de mon iPhone');
  check(
    heic.size?.[0] === 320 && heic.size?.[1] === 240,
    `formats: the HEIC decoded by the server, seen by B (${heic.size})`,
  );

  // ---- an SVG: refused in the preview, its format named
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><circle r="20" cx="20" cy="20"/></svg>';
  await pick(a.frame, 'logo.svg', 'image/svg+xml', Buffer.from(svg));
  check(
    await until(async () =>
      (await panel(a.frame).textContent()).includes(
        'Format non pris en charge (SVG) : envoie une image JPEG, PNG, WebP, GIF, AVIF ou HEIC.',
      ),
    ),
    'formats: an SVG refused in the preview, its format named',
  );
  check((await panel(a.frame).locator('.upload-choice').count()) === 0, 'formats: no Sticker / Image / Emoji for it');
  await shot(a.page, '05i-svg-refused');
  await panel(a.frame).getByRole('button', { name: 'Annuler' }).click();

  // ---- a screenshot pasted in the field: the same panel, sent as an image
  const shotPng = (await png(a.frame, 640, 360, '#118ab2')).toString('base64');
  await a.frame.locator('[data-name="text"]').evaluate((field, data) => {
    const bytes = Uint8Array.from(atob(data), c => c.charCodeAt(0));
    const dt = new DataTransfer();
    dt.items.add(new File([bytes], 'image.png', { type: 'image/png' }));
    field.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
  }, shotPng);
  check(
    await until(async () => (await panel(a.frame).locator('.upload-choice').count()) === 1),
    'formats: an image pasted in the field — its preview with Sticker, Image, Emoji',
  );
  check((await fieldValue(a.frame.locator('[data-name="text"]'))) === '', 'formats: nothing pasted as text');
  await shot(a.page, '05j-pasted');
  await a.frame.getByRole('button', { name: /^Image/ }).click();
  await say(a.frame, 'capture collée');
  const pasted = await seen(b, 'capture collée');
  check(pasted.size?.[0] === 640, `formats: the pasted image sent and seen by B (${pasted.size})`);

  // ---- a 5000 px picture: reduced to 4096 px by the panel, in WebP, before it leaves
  const big = await png(a.frame, 5000, 3000, '#ef476f');
  await pick(a.frame, 'grande.png', 'image/png', big);
  await a.frame.getByRole('button', { name: /^Image/ }).click();
  const [sent] = await Promise.all([
    a.page.waitForRequest(r => r.url().endsWith('/api/media') && r.method() === 'POST', { timeout: 20000 }),
    say(a.frame, 'très grande image'),
  ]);
  const body = sent.postDataBuffer() ?? Buffer.alloc(0),
    size = webpSize(body);
  check(
    size?.[0] === 4096 && size?.[1] === 2458,
    `formats: a 5000 × 3000 picture sent as a WebP of ${size?.join(' × ')} (${Math.round(body.length / 1024)} kB, ` +
      `${Math.round(big.length / 1024)} kB chosen)`,
  );
  const reduced = await seen(b, 'très grande image');
  check(reduced.size?.[0] === 800, `formats: shown to B at 800 px (${reduced.size})`);

  // ---- above 50 MB: a still picture the browser reads, compressed on the device; a HEIC, refused for its weight
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'slopesque-e2e-')),
    heavyBmp = path.join(tmp, 'scan.bmp'),
    heavyHeic = path.join(tmp, 'IMG_0043.HEIC');
  fs.writeFileSync(heavyBmp, bmp(3800));
  fs.writeFileSync(heavyHeic, Buffer.concat([fixture('photo.heic'), Buffer.alloc(51 * 1024 * 1024)]));
  const MB = 1024 * 1024,
    bmpSize = fs.statSync(heavyBmp).size,
    heicSize = fs.statSync(heavyHeic).size;
  await pickPath(a.frame, heavyBmp);
  await a.frame.getByRole('button', { name: /^Image/ }).click();
  const [light] = await Promise.all([
    a.page.waitForRequest(r => r.url().endsWith('/api/media') && r.method() === 'POST', { timeout: 30000 }),
    say(a.frame, 'scan de 55 Mo'),
  ]);
  const lightBody = light.postDataBuffer() ?? Buffer.alloc(0),
    lightSize = webpSize(lightBody);
  check(
    lightSize?.[0] === 3800 && lightBody.length < 50 * MB,
    `formats: a BMP of ${(bmpSize / MB).toFixed(1)} MB compressed on the device: a WebP of ${lightSize?.join(' × ')}, ` +
      `${Math.round(lightBody.length / 1024)} kB`,
  );
  const scan = await seen(b, 'scan de 55 Mo');
  check(scan.size?.[0] === 800, `formats: the compressed picture shown to B (${scan.size})`);
  await pickPath(a.frame, heavyHeic);
  const heavyText = `Image trop lourde (${Math.ceil(heicSize / MB)} Mo) : elle n'a pas pu être allégée sous 50 Mo.`;
  check(
    await until(async () => (await panel(a.frame).textContent()).includes(heavyText)),
    `formats: a HEIC of ${(heicSize / MB).toFixed(1)} MB refused in the preview, its weight said`,
  );
  check((await panel(a.frame).locator('.upload-choice').count()) === 0, 'formats: nothing to send for it');
  await shot(a.page, '05k-too-heavy');
  await panel(a.frame).getByRole('button', { name: 'Annuler' }).click();
  fs.rmSync(tmp, { recursive: true, force: true });

  // ---- an animated GIF: the viewer offers « GIF », the server's GIF downloaded
  await pick(a.frame, 'blink.gif', 'image/gif', fixture('blink.gif'));
  await a.frame.getByRole('button', { name: /^Image/ }).click();
  await say(a.frame, 'ça clignote');
  const gif = await seen(b, 'ça clignote');
  check(await open(b, gif.msg), 'formats: B opens the animated picture in the viewer');
  await b.frame.locator('.lightbox').getByRole('button', { name: 'Télécharger', exact: true }).click();
  const items = await b.frame.getByRole('menuitem').allTextContents();
  check(
    items.includes('GIF') && !items.includes('PNG'),
    `formats: an animated picture offers GIF, not PNG (${items.join(', ')})`,
  );
  const [file] = await Promise.all([
    b.page.waitForEvent('download', { timeout: 20000 }),
    b.frame.getByRole('menuitem', { name: 'GIF' }).click(),
  ]);
  const data = fs.readFileSync(await file.path());
  check(
    /^slopesque-lea-\d{4}-\d{2}-\d{2}-\d{4}\.gif$/.test(file.suggestedFilename()) &&
      data.subarray(0, 4).toString() === 'GIF8',
    `formats: « GIF » gives the server's GIF, named ${file.suggestedFilename()} by the panel, a standard GIF`,
  );
  await b.page.keyboard.press('Escape');
  await closed(b);
}
