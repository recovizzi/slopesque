// The published book's QR code (openspec add-book-app, book-publish « Télécharger et copier le QR code »): « Télécharger
// le QR code » saves PNG, JPG and SVG named after the book — the pictures read back by the browser: at least 1024 px,
// white margin, a black finder module; the SVG well-formed, one path, no picture in it —; a right click on the code
// opens the game's own menu, whose « Copier l’image » puts a PNG in the clipboard (read back) and says « QR code
// copié »; Shift+F10 on the focused code opens it too, Escape gives the focus back (its ring shot). Its screens: the
// download menu and the code's menu open, light and dark, 360 and 780 px.
import fs from 'node:fs';
import { check, shot, until } from '../lib.mjs';
import { toastSays } from './setup.mjs';

const LABEL = 'Code QR du livre';
const DOWNLOAD = 'Télécharger le QR code';
const FORMATS = [
  ['PNG', 'png'],
  ['JPG', 'jpg'],
  ['SVG (sans perte)', 'svg'],
];

const holder = win => win.getByRole('img', { name: LABEL }).locator('xpath=..');
const codeMenu = f => f.getByRole('menu', { name: LABEL });
const downloadMenu = f => f.getByRole('menu', { name: DOWNLOAD });

/** The picture's size, its margin's and its first dark module's colour (the module side read from the SVG's plan). */
async function pictureFacts(page, bytes, type, side) {
  return page.evaluate(
    async ({ base64, type, side }) => {
      const data = Uint8Array.from(atob(base64), c => c.charCodeAt(0));
      const bmp = await createImageBitmap(new Blob([data], { type }));
      const g = new OffscreenCanvas(bmp.width, bmp.height).getContext('2d');
      g.drawImage(bmp, 0, 0);
      const px = (x, y) => [...g.getImageData(x, y, 1, 1).data.slice(0, 3)];
      const scale = bmp.width / side;
      const mid = Math.floor(4 * scale + scale / 2); // the middle of the first module after the margin
      return {
        w: bmp.width,
        h: bmp.height,
        scale,
        margin: px(Math.floor(scale), Math.floor(scale)),
        dark: px(mid, mid),
      };
    },
    { base64: Buffer.from(bytes).toString('base64'), type, side },
  );
}

const white = c => c.every(v => v >= 245);
const black = c => c.every(v => v <= 10);

/** One format downloaded from the menu `open()` opens: its file's name and bytes. */
async function downloadFrom(page, open, f, label) {
  const done = page.waitForEvent('download', { timeout: 15000 });
  const menu = await open();
  await menu.getByRole('menuitem', { name: label, exact: true }).click();
  const d = await done;
  return { name: d.suggestedFilename(), bytes: fs.readFileSync(await d.path()) };
}

/** The three downloads from « Télécharger le QR code », and one from the code's own menu; the code's menu by a right
 *  click (« Copier l’image ») and by Shift+F10. `slug`: the book's slug (the files' names). */
export async function qrShare(p, win, slug) {
  const f = p.frame,
    page = p.page;
  const openDownload = async () => {
    await win.getByRole('button', { name: DOWNLOAD }).click();
    await downloadMenu(f).waitFor({ timeout: 4000 });
    return downloadMenu(f);
  };
  // the SVG first: its side in modules reads the pictures' plan
  const svg = await downloadFrom(page, openDownload, f, 'SVG (sans perte)');
  const text = svg.bytes.toString('utf8');
  const parsed = await page.evaluate(t => {
    const doc = new DOMParser().parseFromString(t, 'image/svg+xml');
    const root = doc.documentElement;
    return {
      ok: !doc.querySelector('parsererror') && root.localName === 'svg',
      paths: doc.querySelectorAll('path').length,
      embedded: doc.querySelectorAll('image, foreignObject, script').length,
      side: Number(root.getAttribute('viewBox')?.split(' ')[2]),
      fills: [doc.querySelector('rect')?.getAttribute('fill'), doc.querySelector('path')?.getAttribute('fill')],
    };
  }, text);
  check(
    svg.name === `${slug}-qr.svg` && parsed.ok && parsed.paths === 1 && parsed.embedded === 0 && parsed.side >= 29,
    `book publish: « ${DOWNLOAD} » › SVG — ${svg.name}, well-formed, one path, nothing embedded (${JSON.stringify(parsed)})`,
  );
  check(
    white(parsed.fills[0].match(/\d+/g).map(Number)) && black(parsed.fills[1].match(/\d+/g).map(Number)),
    `book publish: the SVG black on white, its colours written in it (${parsed.fills.join(' / ')})`,
  );
  for (const [label, ext] of FORMATS.slice(0, 2)) {
    const file = await downloadFrom(page, openDownload, f, label);
    const magic =
      ext === 'png'
        ? file.bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
        : file.bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]));
    const seen = await pictureFacts(page, file.bytes, ext === 'png' ? 'image/png' : 'image/jpeg', parsed.side);
    check(
      file.name === `${slug}-qr.${ext}` &&
        magic &&
        seen.w === seen.h &&
        seen.w >= 1024 &&
        Number.isInteger(seen.scale) &&
        white(seen.margin) &&
        black(seen.dark),
      `book publish: « ${DOWNLOAD} » › ${label} — ${file.name}, its magic bytes, ${seen.w} × ${seen.h} (${seen.scale} px a module), white margin, black finder (${JSON.stringify(seen)})`,
    );
  }

  // the code's own menu by a right click: the game's, « Copier l’image » then the downloads
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await holder(win).click({ button: 'right' });
  const menu = codeMenu(f);
  check(
    (await until(async () => (await menu.count()) === 1, 4000)) &&
      (await menu.getByRole('menuitem').allInnerTexts()).map(t => t.trim()).join(' | ') ===
        'Copier l’image | PNG | JPG | SVG (sans perte)',
    `book publish: a right click on the QR code opens the game's menu — ${(await menu.getByRole('menuitem').allInnerTexts()).join(' | ')}`,
  );
  await menu.getByRole('menuitem', { name: 'Copier l’image' }).click();
  check(await toastSays(f, 'QR code copié'), 'book publish: « Copier l’image » — « QR code copié »');
  const copied = await page.evaluate(async () => {
    const items = await navigator.clipboard.read();
    const blob = await items[0].getType('image/png');
    const bmp = await createImageBitmap(blob);
    return [blob.type, bmp.width, bmp.height];
  });
  check(
    copied[0] === 'image/png' && copied[1] >= 1024 && copied[1] === copied[2],
    `book publish: the clipboard holds the QR code as a PNG (${copied.join(', ')})`,
  );
  const fromMenu = await downloadFrom(
    page,
    async () => {
      await holder(win).click({ button: 'right' });
      await menu.waitFor({ timeout: 4000 });
      return menu;
    },
    f,
    'PNG',
  );
  check(fromMenu.name === `${slug}-qr.png`, `book publish: the code's menu › PNG — ${fromMenu.name}`);

  // at the keyboard: Shift+F10 on the focused code, Escape gives the focus back
  await holder(win).focus();
  await page.keyboard.press('Shift+F10');
  const opened = await until(async () => (await menu.count()) === 1, 4000);
  await page.keyboard.press('Escape');
  const back =
    (await until(async () => (await menu.count()) === 0, 4000)) &&
    (await holder(win).evaluate(el => el === document.activeElement));
  check(opened && back, 'book publish: Shift+F10 on the focused QR code opens its menu; Escape closes it, focus back');
  await shot(page, '96-book-publish-qr-focus-780-light');
}

/** The share block's screens with the download menu open, then with the code's menu open (`name`'s ending). */
export async function qrScreens(p, win, name) {
  const f = p.frame;
  await win.getByRole('button', { name: DOWNLOAD }).click();
  await downloadMenu(f).waitFor({ timeout: 4000 });
  await shot(p.page, `96-book-publish-qr-download-${name}`);
  await p.page.keyboard.press('Escape');
  await until(async () => (await downloadMenu(f).count()) === 0, 4000);
  await holder(win).click({ button: 'right' });
  await codeMenu(f).waitFor({ timeout: 4000 });
  await shot(p.page, `96-book-publish-qr-menu-${name}`);
  await p.page.keyboard.press('Escape');
  await until(async () => (await codeMenu(f).count()) === 0, 4000);
}
