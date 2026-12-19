// « Terminer » and its downloads (openspec add-book-app, book-export): a drawn book given a
// sound (its `.mph` downloaded, an ambience added to it and a short effect its page turn plays, imported back
// as « Pipo en forêt »); its window — the
// presentation beside the small live book, then the five outputs —; each download made by the panel and read back
// by its structure (files.mjs): the single HTML (then opened offline in Chromium and Firefox: offline.mjs), the site
// archive, the EPUB (its endpapers in its spine; EPUBCheck when Java is there), the screen PDF in pages and in
// spreads, the printer's interior pages after the print report, the one-piece cover, the `.mph`; a version kept for
// each. Returns the single file.
import fs from 'node:fs';
import path from 'node:path';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { check, ROOT, until } from '../lib.mjs';
import { readEpub, readHtml, readMph, readPdf, readSite, sha256, within } from './files.mjs';
import { importFile } from './mph.mjs';
import { silentMp3 } from './offline.mjs';
import { openSample, SAMPLE } from './preview.mjs';
import { cardAction, EDITOR_LOAD, openBook, pane, panel, titles } from './setup.mjs';

export const SOUND_BOOK = 'Pipo en forêt';
const SOUND_ID = '01JF0000000000000000000SND';
/** The effect the page turn of « Pipo en forêt » plays. */
export const TURN_ID = '01JF000000000000000000PAGE';
const CACHE = path.join(ROOT, 'tests/e2e/.cache/book');
/** The bleed (mm) the printer's pages carry on their top, bottom and outer edges. */
const BLEED = 3;

/** The sample's `.mph`, an ambience added on its first interior page and an effect of half a second for its page turn,
 *  imported back under its own title. */
export async function soundBook(p) {
  const f = p.frame,
    app = pane(f);
  await openSample(f);
  await app.getByRole('button', { name: 'Retour' }).click();
  await app.locator('.mph-home').waitFor({ timeout: 10000 });
  if ((await titles(f)).includes(SOUND_BOOK)) return;
  const done = p.page.waitForEvent('download', { timeout: 15000 });
  await cardAction(f, SAMPLE, 'Télécharger le projet (.mph)');
  const files = unzipSync(fs.readFileSync(await (await done).path()));
  const mp3 = new Uint8Array(silentMp3());
  const asset = sha256(mp3);
  const turn = new Uint8Array(silentMp3().subarray(0, 417 * 19));
  const turnAsset = sha256(turn);
  const book = JSON.parse(strFromU8(files['book.json']));
  book.title = SOUND_BOOK;
  book.slug = 'pipo-en-foret';
  book.sound = {
    ...book.sound,
    sounds: [
      { id: SOUND_ID, name: 'Forêt', assetId: asset, kind: 'ambiance', durationS: 1, bytes: mp3.length },
      { id: TURN_ID, name: 'Page', assetId: turnAsset, kind: 'effect', durationS: 0.5, bytes: turn.length },
    ].map(s => ({ ...s, quality: 'normal', volume: 0.8 })),
    cues: [{ pageId: book.pages[1].id, ambianceSoundId: SOUND_ID, silence: false, effectSoundId: null }],
    pageTurnSound: true,
    pageTurnSoundId: TURN_ID,
  };
  files['book.json'] = strToU8(JSON.stringify(book));
  files[`assets/${asset}.mp3`] = mp3;
  files[`assets/${turnAsset}.mp3`] = turn;
  const buffer = Buffer.from(zipSync(files));
  await importFile(p, { name: 'pipo-en-foret.mph', mimeType: 'application/zip', buffer });
  check(
    await until(async () => (await titles(f)).includes(SOUND_BOOK), 15000),
    `book outputs: the sample with an ambience imported — « ${SOUND_BOOK} »`,
  );
}

/** The book open in its studio (from the home, or from another book's studio), then « Terminer »: its window. */
export async function openFinish(f, title) {
  const app = pane(f);
  // the app opened again on the studio of another book (the last one open in the panel before): the home first
  const studio = app.locator('.mph-studio');
  if ((await studio.count()) && (await studio.locator('.mph-studio-title').innerText()) !== title) {
    await app.getByRole('button', { name: 'Retour' }).click();
    await app.locator('.mph-home').waitFor({ timeout: 10000 });
  }
  if (!(await studio.count())) {
    await app.locator('.mph-book-open', { hasText: title }).first().click();
    await app.locator('.mph-studio .draw-editor').waitFor({ timeout: EDITOR_LOAD });
  }
  await app
    .getByRole('region', { name: 'Ma Petite Histoire' })
    .getByRole('button', { name: /Terminer/ })
    .click();
  const win = f.getByRole('dialog', { name: `Terminer « ${title} »` });
  await win.waitFor({ timeout: 15000 });
  return win;
}

/** An output's row clicked (« ‹ Toutes les sorties » first when a narrow window shows another one). */
export async function chooseOutput(win, name) {
  const back = win.getByRole('button', { name: 'Toutes les sorties' });
  if (await back.count()) await back.click();
  await win.getByRole('button', { name: new RegExp(`^${name}`) }).click();
}

/** A button of the window clicked, the file the browser receives kept in the cache. */
export async function download(p, win, button) {
  const done = p.page.waitForEvent('download', { timeout: 180000 });
  await win.getByRole('button', { name: button }).click();
  const d = await done;
  fs.mkdirSync(CACHE, { recursive: true });
  const file = path.join(CACHE, d.suggestedFilename());
  await d.saveAs(file);
  return file;
}

async function html(p, win) {
  await chooseOutput(win, 'Télécharger le livre \\(HTML\\)');
  const file = await download(p, win, /^Télécharger pipo-en-foret\.html/);
  const h = readHtml(file);
  check(
    h.manifest && h.outside.length === 0 && !h.module && h.refsInline,
    `book outputs: the single HTML — its manifest inline, every file a data: address, nothing loaded from elsewhere (${h.outside.join(', ') || 'none outside'})`,
  );
  check(
    h.sounds.length === 2 &&
      h.sounds.every(x => x.startsWith('data:audio/mpeg;base64')) &&
      h.manifest.sound?.pageTurnSoundId === TURN_ID,
    `book outputs: the ambience and the page turn's effect in the single file as data:audio/mpeg, the page turn playing that effect (${h.sounds.join(', ')})`,
  );
  check(
    h.lang === 'fr' && h.title?.includes(SOUND_BOOK) && h.og && h.icon,
    `book outputs: its head — lang ${h.lang}, « ${h.title} », og:description, an icon in data:`,
  );
  await win.getByRole('button', { name: 'Archive site web', exact: true }).click();
  const s = readSite(await download(p, win, /^Télécharger pipo-en-foret-site\.zip/));
  check(
    s.hasReader && s.refs > 0 && s.missing.length === 0 && s.hashed && s.fingerprints,
    `book outputs: the site archive — index.html, ${s.script}, manifest.json and its ${s.refs} files by their SHA-256 (${s.missing.join(', ') || 'none missing'})`,
  );
  await win.getByRole('button', { name: 'Un seul fichier', exact: true }).click();
  return { file, pages: h.manifest.textures.pages.length };
}

/** The EPUB's spine as the open book's spreads: its `pages` (covers included) and the two endpapers, n + 4 in all,
 *  their sides alternating from the cover on the right; the endpapers facing page 1 and the last page, one JPEG at the
 *  pages' size for both, without words, sound or button. */
export function epubSpine(e, pages, what) {
  const n = pages - 2;
  const name = i => `page-${String(i).padStart(3, '0')}`;
  const ids = [name(0), 'endpaper-front', ...Array.from({ length: n }, (_, i) => name(i + 1)), 'endpaper-back'];
  check(
    e.spine === n + 4 && e.sides === 'RL'.repeat(n / 2 + 2) && [...ids, name(n + 1)].join() === e.ids.join(),
    `${what}: the EPUB's spine — ${n + 4} pages for ${n} interior ones, the endpapers facing page 1 and page ${n} (${e.sides})`,
  );
  const [front, back] = e.endpapers;
  check(
    e.endpapers.length === 2 &&
      front.path === back.path &&
      front.w > 0 &&
      Math.abs(front.w - e.page1.w) <= 1 &&
      Math.abs(front.h - e.page1.h) <= 1 &&
      !front.words &&
      !back.words,
    `${what}: the EPUB's endpapers — one JPEG ${front?.w} × ${front?.h} for both, at the pages' size (${e.page1.w} × ${e.page1.h}), no words`,
  );
}

async function epub(p, win, pages) {
  await chooseOutput(win, 'Livre numérique \\(EPUB\\)');
  const e = await readEpub(await download(p, win, /^Télécharger l’EPUB/));
  check(
    e.first.name === 'mimetype' && e.first.method === 0 && e.first.extra === 0,
    `book outputs: the EPUB's first entry « mimetype », stored, no extra field (${JSON.stringify(e.first)})`,
  );
  check(
    e.opf && e.meta.length === 0 && e.nav && e.cover,
    `book outputs: the EPUB's OPF, its metadata, nav.xhtml and its cover image (missing ${e.meta.join(', ') || 'nothing'})`,
  );
  epubSpine(e, pages, 'book outputs');
  check(
    e.orphans.length === 0 && e.absent.length === 0 && e.viewports,
    `book outputs: every picture and sound in the OPF and back, each viewport its JPEG's size`,
  );
  check(
    e.audio.length === 1 && e.audio[0].loop && !e.audio[0].auto,
    `book outputs: one <audio>, looped, never autoplay — the page turn's sound not in the EPUB (${JSON.stringify(e.audio)})`,
  );
  if (e.epubcheck === null)
    console.log('  (book outputs: no Java or no EPUBCheck jar here — left to the CI’s EPUBCheck job)');
  else check(e.epubcheck.length === 0, `book outputs: EPUBCheck — no error (${e.epubcheck.join(' | ')})`);
}

async function pdfs(p, win, pages) {
  await chooseOutput(win, 'PDF');
  const screen = await readPdf(await download(p, win, /^Télécharger le PDF écran/));
  check(
    screen.head === '%PDF-' && screen.pages.length === pages && screen.jpegs >= pages && screen.srgb && !screen.cmyk,
    `book outputs: the screen PDF — ${screen.pages.length} pages for ${pages}, a JPEG each, sRGB intent, no CMYK `,
  );
  await win.getByRole('checkbox', { name: /En planches/ }).check();
  const spreads = await readPdf(await download(p, win, /^Télécharger le PDF écran/));
  check(
    spreads.pages.length === (pages - 2) / 2 + 3,
    `book outputs: the screen PDF in spreads — the covers alone, the open book between (${spreads.pages.length} pages)`,
  );
  await win.getByRole('button', { name: 'Imprimeur', exact: true }).click();
  check(
    await until(async () => /Rapport d’impression/.test(await win.innerText()), 10000),
    'book outputs: the printer PDF — the print report shown first (F-192)',
  );
  await win.getByRole('checkbox', { name: 'Traits de coupe' }).check();
  const print = await readPdf(await download(p, win, /^Pages intérieures/));
  // the bleed on the outer edge only across (none on the binding's side), on both edges up and down
  const boxes = print.pages.every(
    b =>
      within(b.trim, b.bleed) &&
      within(b.bleed, b.media) &&
      b.media.w > b.bleed.w &&
      Math.abs(b.bleed.w - b.trim.w - BLEED) < 0.01,
  );
  const t = print.pages[0]?.trim;
  check(
    print.pages.length === pages - 2 && boxes && Math.abs(print.pages[0].bleed.h - t.h - 2 * BLEED) < 0.01,
    `book outputs: the printer PDF — ${print.pages.length} interior pages, MediaBox ⊇ BleedBox ⊇ TrimBox, ${BLEED} mm of bleed, the crop marks' room (trim ${t?.w.toFixed(2)} × ${t?.h.toFixed(2)} mm)`,
  );
  const cover = await readPdf(await download(p, win, /^Couverture \(/));
  check(
    cover.pages.length === 1 && cover.pages[0].trim.w > 2 * t.w,
    `book outputs: the printer's cover — one page, ${cover.pages[0]?.trim.w.toFixed(1)} mm wide (flaps, back, spine, front)`,
  );
}

async function mph(p, win) {
  await chooseOutput(win, 'Projet à partager \\(\\.mph\\)');
  const m = readMph(await download(p, win, /^Télécharger pipo-en-foret\.mph/));
  check(
    m.info && m.book && m.pages > 0 && m.assets && m.mp3 && !m.versions,
    `book outputs: the .mph — mph.json, book.json, ${m.pages} pages, its assets by their SHA-256 (the MP3 too), no versions`,
  );
}

/** « Pipo en forêt » made alone (`soundBook` in a panel of its own): the seed of a step run without `outputs`. */
export async function soundBookSeed(L) {
  const p = await panel(L, { w: 780, h: 720 });
  await openBook(p.frame);
  await soundBook(p);
  await p.page.close();
}
/** Its single HTML downloaded (what `outputs` returns), alone: the seed of a step that opens that file. */
export async function singleFile(L) {
  const p = await panel(L, { w: 780, h: 720 });
  await openBook(p.frame);
  const win = await openFinish(p.frame, SOUND_BOOK);
  await win.getByRole('button', { name: 'Suivant' }).click();
  await chooseOutput(win, 'Télécharger le livre \\(HTML\\)');
  const file = await download(p, win, /^Télécharger pipo-en-foret\.html/);
  await p.page.close();
  return file;
}

/** « Versions » lists one per output. */
async function versions(f, win) {
  await win.getByRole('button', { name: 'Fermer' }).first().click();
  await pane(f)
    .getByRole('button', { name: /^Versions/ })
    .click();
  await f.getByRole('menuitem', { name: 'Toutes les versions…' }).click();
  const list = f.getByRole('dialog', { name: /^Versions de/ });
  await list.waitFor();
  const names = ['HTML du', 'Archive site du', 'EPUB du', 'PDF écran du', 'PDF imprimeur du', 'PDF couverture du'];
  let missing = [];
  await until(async () => {
    const kept = await list.innerText();
    missing = [...names, 'Projet .mph du'].filter(n => !kept.includes(n));
    return missing.length === 0;
  }, 10000);
  check(missing.length === 0, `book outputs: a version kept for each output (${missing.join(', ') || 'all there'})`);
  await list.getByRole('button', { name: 'Fermer' }).first().click();
}

export async function outputs(L) {
  const p = await panel(L, { w: 780, h: 720 });
  const f = p.frame;
  await openBook(f);
  await soundBook(p);
  const win = await openFinish(f, SOUND_BOOK);
  check(
    (await win.getByRole('tab', { name: '1 · Présentation', selected: true }).count()) === 1 &&
      (await until(async () => (await win.locator('.mph-preview.is-inset canvas').count()) === 1, 15000)),
    'book outputs: « Terminer » — the presentation first, the small book live beside it',
  );
  await win.getByRole('button', { name: 'Suivant' }).click();
  const { file, pages } = await html(p, win);
  await epub(p, win, pages);
  await pdfs(p, win, pages);
  await mph(p, win);
  await versions(f, win);
  await p.page.close();
  return file;
}
