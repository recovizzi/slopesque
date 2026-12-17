// The books host's home book, made again (add-book-app, R3-12): `pnpm build`, then `pnpm --filter @slopesque/e2e
// home-book`. Its words and drawings (home-book-source/) become a project `.mph` by the book's model; the app itself —
// the real extension against the built server, as the suites run it — imports it, opens each page in the studio (the
// Texte riche draws its pictures there), then « Terminer › Archive site web » renders the book as a publication
// would. The archive's manifest and textures are written into apps/server/home-book/ (each file by its SHA-256, the
// manifest naming them so), within the weight the server accepts. Commit what changed.
import fs from 'node:fs';
import path from 'node:path';
import { strFromU8, unzipSync } from 'fflate';
import { mapManifestFiles } from '@slopesque/book';
import { check, player, ROOT, startServer, until } from './lib.mjs';
import { createRoom, enter, finish } from './room.mjs';
import { importFile } from './book/mph.mjs';
import { chooseOutput, download, openFinish } from './book/outputs.mjs';
import { cardAction, openBook, pane, panel, titles } from './book/setup.mjs';
import { homeMph } from './home-book-source/project.mjs';
import { TITLE } from './home-book-source/story.mjs';

const OUT = path.join(ROOT, 'apps/server/home-book');
/** What the server accepts at most (apps/server/src/books/home-book.ts HOME_BOOK_MAX_BYTES). */
const MAX_BYTES = 2 * 1024 * 1024;
const version = JSON.parse(fs.readFileSync(path.join(ROOT, 'apps/extension/package.json'), 'utf8')).version;

/** Each interior page shown in the studio once, its rich text's picture made and saved; the studio left open. */
async function visitPages(p, count) {
  const app = pane(p.frame);
  await app.locator('.mph-book-open', { hasText: TITLE }).first().click();
  await app.locator('.mph-studio .draw-editor').waitFor({ timeout: 20000 });
  const nav = () => app.locator('.mph-page-nav-label').innerText();
  const saved = () => until(async () => (await app.locator('.mph-save').innerText()) === 'Enregistré', 20000);
  for (let n = 1; n <= count; n++) {
    check(
      await until(async () => new RegExp(`Page ${n}\\s*/\\s*${count}`).test(await nav()), 10000),
      `home book: page ${n} in the studio`,
    );
    await p.page.waitForTimeout(1500);
    await saved();
    if (n < count) {
      await app
        .locator('.mph-editor-pane')
        .click({ position: { x: 5, y: 5 } })
        .catch(() => {});
      await p.page.keyboard.press('PageDown');
    }
  }
}

/** Every rich layer of the book's project has its picture (the `.mph` downloaded again). */
async function picturesMade(p) {
  const done = p.page.waitForEvent('download', { timeout: 30000 });
  await cardAction(p.frame, TITLE, 'Télécharger le projet (.mph)');
  const files = unzipSync(fs.readFileSync(await (await done).path()));
  const rich = Object.entries(files)
    .filter(([n]) => n.startsWith('pages/'))
    .flatMap(([, b]) => JSON.parse(strFromU8(b)).draw.layers.filter(l => l.kind === 'rich'));
  return rich.length > 0 && rich.every(l => l.picture !== null);
}

/** The site archive's manifest and textures written into the server's folder, by their fingerprints. */
function writeBook(zip) {
  const files = unzipSync(fs.readFileSync(zip));
  const manifest = JSON.parse(strFromU8(files['manifest.json']));
  const kept = new Map();
  const bare = mapManifestFiles(manifest, ref => {
    const sha = /([0-9a-f]{64})\.(webp|mp3)$/.exec(ref);
    kept.set(`${sha[1]}.${sha[2]}`, files[ref]);
    return sha[1];
  });
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });
  const json = `${JSON.stringify(bare)}\n`;
  fs.writeFileSync(path.join(OUT, 'manifest.json'), json);
  let bytes = json.length;
  for (const [name, body] of kept) {
    fs.writeFileSync(path.join(OUT, name), body);
    bytes += body.length;
  }
  return { bytes, files: kept.size, pages: bare.textures.pages.length };
}

await startServer();
const key = createRoom('Livre d’accueil (fabrication)');
const L = await player('light', { downloads: true });
await enter(L, 'Atelier', key);
const p = await panel(L, { w: 1280, h: 760 });
await openBook(p.frame);
const { buffer, pages } = homeMph({ extensionVersion: version });
const file = { name: 'ma-petite-histoire.mph', mimeType: 'application/zip', buffer };
// a first book: the empty home's own button, else « Nouveau livre ▾ › Importer un projet .mph… »
const first = pane(p.frame).getByRole('button', { name: 'Importer un projet .mph', exact: true });
if (await first.count()) {
  const [chooser] = await Promise.all([p.page.waitForEvent('filechooser'), first.click()]);
  await chooser.setFiles(file);
} else await importFile(p, file);
check(await until(async () => (await titles(p.frame)).includes(TITLE), 15000), `home book: « ${TITLE} » imported`);
await visitPages(p, pages.length - 2);
const win = await openFinish(p.frame, TITLE);
await win.getByRole('button', { name: 'Suivant' }).click();
await chooseOutput(win, 'Télécharger le livre \\(HTML\\)');
await win.getByRole('button', { name: 'Archive site web', exact: true }).click();
const archive = await download(p, win, /^Télécharger ma-petite-histoire-site\.zip/);
await win.getByRole('button', { name: 'Fermer' }).first().click();
await pane(p.frame).getByRole('button', { name: 'Retour' }).click();
await pane(p.frame).locator('.mph-home').waitFor({ timeout: 10000 });
check(await picturesMade(p), 'home book: every page text has its picture');
const made = writeBook(archive);
check(
  made.bytes <= MAX_BYTES,
  `home book: ${made.pages} textures of pages, ${made.files} files, ${(made.bytes / 1024).toFixed(0)} Ko (at most ${MAX_BYTES / 1024} Ko) in apps/server/home-book/`,
);
await p.page.close();
await finish(L);
