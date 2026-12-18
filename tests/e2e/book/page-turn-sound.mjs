// The import window's player and the page turn's sound (R4-07, R4-08; book-app « Sons d'un livre », book-reader
// « Bruit de page »): in the sample's Sons tab, a WAV chosen — the small player sits under its name and above « Nom »,
// its <audio> plays when Play is pressed, and stops when the window closes —, imported as an effect; « Bruit de page »
// set to that effect (the list marks it); « Importer un son… »: a longer WAV, the effect proposed, only its first 3 s
// said heard, chosen once imported, one step (Ctrl+Z takes it away and gives « Porte » back, Ctrl+Y both again);
// « Écouter depuis cette page »: a page turned in the preview plays the chosen sound. The downloaded single file of
// « Pipo en forêt » (outputs.mjs: its page turn plays its own sound) opened offline: a turn plays it there too. Then
// the window and the setting in light and dark, at 780 and 360 px (R4-07-*, R4-08-*).
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { check, shot, until } from '../lib.mjs';
import { TURN_ID } from './outputs.mjs';
import { openSample, SAMPLE } from './preview.mjs';
import { openBook, pane, panel } from './setup.mjs';
import { wav } from './sound.mjs';

const tab = f => pane(f).locator('.mph-sounds-tab');
const choice = f => tab(f).getByRole('combobox', { name: 'Bruit de page' });
const LONG_TURN = 'Comme bruit de page, seules ses 3 premières secondes s’entendront.';
const audio = f => f.evaluate(() => window.__MPH_TEST__?.getAudio() ?? null);

/** The Sons tab of the sample (through « Propriétés » in a narrow panel). */
async function soundsTab(f, w) {
  await openBook(f);
  await openSample(f);
  if (w < 900) await pane(f).getByRole('button', { name: 'Propriétés' }).click();
  await pane(f).getByRole('tab', { name: 'Sons' }).click();
  await tab(f).waitFor();
}

/** A WAV chosen in the Sons tab (`turn`: through « Bruit de page › Importer un son… »): the import window, read. */
async function choose(f, name, seconds, turn = false) {
  await tab(f)
    .locator(turn ? 'input[aria-label="Son du bruit de page"]' : 'input[type="file"]')
    .first()
    .setInputFiles({ name, mimeType: 'audio/wav', buffer: wav(seconds, 600) });
  const win = f.getByRole('dialog', { name: 'Importer un son' });
  await win.getByRole('textbox', { name: 'Nom' }).waitFor({ timeout: 10000 });
  return { win, player: win.getByRole('group', { name: `Lecteur : ${name}` }) };
}

const playing = win => win.locator('audio').evaluate(a => !a.paused && a.currentTime > 0.2);

export async function pageTurnSound(L) {
  const p = await panel(L, { w: 1280, h: 700 });
  const f = p.frame;
  await soundsTab(f, 1280);

  // R4-07: the player under the file's name, above « Nom »; Play plays the file; closing the window stops it
  const { win, player } = await choose(f, 'porte.wav', 1.5);
  const [file, box, name] = await Promise.all([
    win.locator('.mph-sound-import-file').boundingBox(),
    player.boundingBox(),
    win.getByRole('textbox', { name: 'Nom' }).boundingBox(),
  ]);
  check(
    file.y + file.height <= box.y && box.y + box.height <= name.y,
    'book: R4-07 — the import window’s player under the file’s name, above « Nom »',
  );
  await player.getByRole('button', { name: 'Écouter porte.wav' }).click();
  const plays = await until(() => playing(win), 5000);
  const time = await player.locator('.mini-player-time').innerText();
  check(plays && / \/ 0:02$/.test(time), `book: R4-07 — Play: the window’s <audio> plays the file (${time})`);
  await player.getByRole('button', { name: 'Mettre en pause porte.wav' }).click();
  await win.getByRole('button', { name: 'Importer' }).click();
  check(await until(async () => (await win.count()) === 0, 20000), 'book: R4-07 — « Porte » imported');
  const again = await choose(f, 'vent.wav', 3);
  await again.player.getByRole('button', { name: 'Écouter vent.wav' }).click();
  await until(() => playing(again.win), 5000);
  const element = await again.win.locator('audio').elementHandle();
  await again.win.getByRole('button', { name: 'Annuler' }).click();
  check(
    (await again.win.count()) === 0 && (await element.evaluate(a => a.paused && !a.getAttribute('src'))),
    'book: R4-07 — the window closed: its sound stopped, its file let go',
  );

  // R4-08: « Porte » turns the pages, the list says so
  await choice(f).selectOption({ label: 'Porte' });
  const porte = await choice(f).inputValue();
  const row = await tab(f).locator('.mph-sounds .list-row').filter({ hasText: 'Porte' }).innerText();
  check(/Bruit de page/.test(row), `book: R4-08 — « Porte » chosen for the page turn, the list says so (${row})`);
  const offered = await choice(f).locator('option').allInnerTexts();
  check(
    offered[0] === 'Aucun' && offered[1] === 'Froissement (intégré)' && offered.at(-1) === 'Importer un son…',
    `book: R4-08 — « Bruit de page » offers ${offered.join(', ')}`,
  );

  // « Importer un son… »: the effect proposed, only its first 3 s heard, chosen once imported, one step
  const turn = await choose(f, 'cloche.wav', 4.5, true);
  const effect = await turn.win.getByRole('button', { name: 'Bruitage' }).getAttribute('aria-pressed');
  const said = await turn.win.getByText(LONG_TURN).count();
  check(effect === 'true' && said === 1, 'book: R4-08 — imported for the page turn: an effect, its first 3 s said');
  await turn.win.getByRole('button', { name: 'Importer' }).click();
  await until(async () => (await turn.win.count()) === 0, 20000);
  const cloche = await choice(f).inputValue();
  const rows = () => tab(f).locator('.mph-sounds .list-row').count();
  const count = await rows();
  check(cloche !== porte && /^[0-9A-Z]{26}$/.test(cloche), `book: R4-08 — « Cloche » imported and chosen (${cloche})`);
  await tab(f).getByRole('button', { name: 'Tout voir' }).focus();
  await p.page.keyboard.press('Control+z');
  const undone = await until(
    async () => (await choice(f).inputValue()) === porte && (await rows()) === count - 1,
    5000,
  );
  await p.page.keyboard.press('Control+y');
  const redone = await until(async () => (await choice(f).inputValue()) === cloche && (await rows()) === count, 5000);
  check(undone && redone, 'book: R4-08 — one step: Ctrl+Z takes « Cloche » away and gives « Porte » back, Ctrl+Y both');

  // the preview: a page turned plays « Cloche »
  await f.evaluate(() => localStorage.setItem('slp-book-test', '1'));
  // the Sons tab taller than the panel: its column scrolls to its last button
  await tab(f).getByRole('button', { name: 'Écouter depuis cette page' }).click();
  const preview = f.getByRole('dialog', { name: `Aperçu de « ${SAMPLE} »` });
  await preview.waitFor({ timeout: 15000 });
  await until(() => f.evaluate(() => Boolean(window.__MPH_TEST__?.getAudio())), 15000);
  await f.evaluate(async () => {
    const api = window.__MPH_TEST__;
    api.goToSpread(2);
    await api.whenIdle();
    api.simulateDrag({ side: 'right', u: 0.95, v: 0.5 }, { side: 'right', u: -0.9, v: 0.5 }, 12);
    await api.whenIdle();
  });
  const heard = await until(async () => (await audio(f))?.turnSound === cloche, 8000);
  const a = await audio(f);
  check(heard, `book: R4-08 — a page turned in the preview plays « Cloche » (${a?.turns} turns, ${a?.turnSound})`);
  await p.page.keyboard.press('Escape');
  await until(async () => (await preview.count()) === 0, 5000);
  await p.page.close();
  await captures(L);
}

/** The downloaded single file of « Pipo en forêt », offline in Chromium: its page turn plays its own effect. */
export async function offlineTurn(file) {
  const browser = await chromium.launch({
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  });
  const context = await browser.newContext({ viewport: { width: 900, height: 600 } });
  await context.setOffline(true);
  const page = await context.newPage();
  await page.goto(`${pathToFileURL(file).href}?test=1`);
  await until(() => page.evaluate(() => !!window.__MPH_TEST__), 30000);
  await page.evaluate(() => window.__MPH_TEST__.whenIdle());
  await page.keyboard.press('x'); // the first gesture: the sound starts
  await page.evaluate(async () => {
    const api = window.__MPH_TEST__;
    const c = document.querySelector('canvas').getBoundingClientRect();
    api.simulateDrag({ x: c.width * 0.75, y: c.height / 2 }, { x: c.width * 0.1, y: c.height / 2 }, 20);
    await api.whenIdle();
  });
  const turn = () => page.evaluate(() => window.__MPH_TEST__.getAudio()?.turnSound ?? null);
  const heard = await until(async () => (await turn()) === TURN_ID, 8000);
  check(heard, `book offline: R4-08 — the page turn plays the book’s own effect (${await turn()})`);
  await browser.close();
}

/** R4-07's window (its player playing), R4-08's setting, the list's mark and the import: light, dark, 780, 360. */
async function captures(L) {
  for (const colors of ['light', 'dark'])
    for (const w of [780, 360]) {
      const p = await panel(L, { w, h: 620, colors });
      const f = p.frame;
      await soundsTab(f, w);
      await choice(f).selectOption({ label: 'Cloche' });
      await choice(f).evaluate(e => e.scrollIntoView({ block: 'center' }));
      await p.page.mouse.move(5, 5);
      await shot(p.page, `R4-08-page-turn-setting-${colors}-${w}`);
      await tab(f)
        .locator('.list-row')
        .first()
        .evaluate(e => e.scrollIntoView({ block: 'center' }));
      await shot(p.page, `R4-08-page-turn-mark-${colors}-${w}`);
      const turn = await choose(f, 'cloche.wav', 4.5, true);
      await shot(p.page, `R4-08-page-turn-import-${colors}-${w}`);
      await turn.win.getByRole('button', { name: 'Annuler' }).click();
      const { win, player } = await choose(f, 'porte-qui-grince.wav', 1.5);
      await player.getByRole('button', { name: 'Écouter porte-qui-grince.wav' }).click();
      await until(() => playing(win), 5000);
      await player.getByRole('button', { name: 'Mettre en pause porte-qui-grince.wav' }).click();
      await shot(p.page, `R4-07-import-player-${colors}-${w}`);
      await win.getByRole('button', { name: 'Annuler' }).click();
      await p.page.close();
    }
  check(true, 'book: R4-07, R4-08 — the player, the page turn’s setting and import in light and dark, at 780 and 360');
}
