// The book's sounds (openspec add-book-app, book-app « Sons d'un livre », « Poser les sons sur les pages », sound « Le
// son des livres dans le lecteur de l'en-tête »; TS-SON-01, 03, 17 to 19, 22): in the drawn book's studio, two WAV
// files imported from the Sons tab — 25 s offered as an ambience, 2 s as an effect —, compressed in the panel to MP3
// (an MP3 stored, its size shown); « Forêt » put on page 2 by choosing it then touching the page, « Silence » on page
// 6, « Mouette » carried by the mouse onto page 3 (the frieze: Forêt from page 2 to 5); the Page tab says what is
// heard. « Écouter depuis cette page » opens the preview, the engine in its test mode (its virtual audio clock,
// `getAudio()`): nothing before page 2, Forêt and Mouette on spread 2, Forêt still on spread 3, silence on spread 4;
// the header's player shows « Ma Petite Histoire · Pipo le petit nuage », « Aperçu · ambiance Forêt », and the panel
// away (its tab hidden) pauses it, nothing playing again when it comes back. Then the tab's screens in light and dark,
// at 360, 780 and 1280 px, and in a low panel.
import { check, shot, until } from '../lib.mjs';
import { phaseOf } from '../run/sound-site.mjs';
import { openSample } from './preview.mjs';
import { openBook, pane, panel } from './setup.mjs';

const SAMPLE = 'Pipo le petit nuage';

/** A mono 16-bit WAV of `seconds` of a sine at `hz` (22.05 kHz: the panel resamples it). */
export function wav(seconds, hz) {
  const rate = 22_050,
    n = Math.round(seconds * rate),
    b = Buffer.alloc(44 + 2 * n);
  b.write('RIFF', 0);
  b.writeUInt32LE(36 + 2 * n, 4);
  b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24);
  b.writeUInt32LE(2 * rate, 28);
  b.writeUInt16LE(2, 32);
  b.writeUInt16LE(16, 34);
  b.write('data', 36);
  b.writeUInt32LE(2 * n, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(8000 * Math.sin((2 * Math.PI * hz * i) / rate)), 44 + 2 * i);
  return b;
}

const tab = f => pane(f).locator('.mph-sounds-tab');
const audio = f => f.evaluate(() => window.__MPH_TEST__?.getAudio() ?? null);
const dialog = f => f.getByRole('dialog', { name: `Aperçu de « ${SAMPLE} »` });

/** A WAV chosen in the Sons tab's file field: the window, its kind, « Importer », the window gone. */
async function importWav(f, name, seconds, hz, kind) {
  await tab(f)
    .locator('input[type="file"]')
    .first() // the list's (the page turn's choice has its own)
    .setInputFiles({ name, mimeType: 'audio/wav', buffer: wav(seconds, hz) });
  const win = f.getByRole('dialog', { name: 'Importer un son' });
  await win.getByRole('button', { name: 'Importer' }).waitFor({ timeout: 10000 });
  const guessed = await win.getByRole('button', { name: kind, exact: true }).getAttribute('aria-pressed');
  await win.getByRole('button', { name: 'Importer' }).click();
  const done = await until(async () => (await win.count()) === 0, 20000);
  return guessed === 'true' && done;
}

/** The first bytes of the MP3 files the book keeps (OPFS: the extension's storage in Chromium). */
const storedMp3 = f =>
  f.evaluate(async () => {
    const found = [];
    const walk = async dir => {
      for await (const [name, h] of dir.entries())
        if (h.kind === 'directory') await walk(h);
        else if (name.endsWith('.mp3'))
          found.push([...new Uint8Array(await (await h.getFile()).slice(0, 3).arrayBuffer())]);
    };
    await walk(await navigator.storage.getDirectory());
    return found;
  });

export async function sounds(L) {
  const p = await panel(L, { w: 1280, h: 700 });
  const f = p.frame;
  await openBook(f);
  await openSample(f);
  const app = pane(f);
  await app.getByRole('tab', { name: 'Sons' }).click();
  await tab(f).waitFor();

  check(
    await importWav(f, 'foret.wav', 25, 330, 'Ambiance'),
    'book: sounds — a 25 s WAV offered as an ambience, imported',
  );
  check(
    await importWav(f, 'mouette.wav', 2, 880, 'Bruitage'),
    'book: sounds — a 2 s WAV offered as an effect, imported',
  );
  const rows = await tab(f).locator('.mph-sounds .list-row').allInnerTexts();
  const mp3 = await storedMp3(f);
  check(
    rows.length === 2 &&
      /Foret[\s\S]*Ambiance[\s\S]*0:25 · 29\d Ko · normale/.test(rows[0]) &&
      /0:02 · 2\d Ko · normale/.test(rows[1]) &&
      mp3.length >= 2 &&
      mp3.every(b => (b[0] === 0xff && (b[1] & 0xe0) === 0xe0) || String.fromCharCode(...b) === 'ID3'),
    `book: sounds — compressed in the panel, MP3 files kept (${mp3.length}), their size shown (${rows.join(' | ')})`,
  );
  const total = await tab(f).locator('.mph-sounds-total').innerText();
  check(/^2 sons · 3\d\d Ko$/.test(total), `book: sounds — the total (${total})`);

  // Forêt chosen then page 2 touched; « Silence » on page 6; Mouette carried by the mouse onto page 3
  await tab(f).getByRole('button', { name: 'Choisir Foret pour le poser sur une page' }).click();
  await tab(f).getByRole('button', { name: 'Poser sur la page 2' }).click();
  await tab(f).getByRole('button', { name: 'Choisir « Silence » pour le poser sur une page' }).click();
  await tab(f).getByRole('button', { name: 'Poser sur la page 6' }).click();
  const target = tab(f).getByRole('button', { name: 'Ouvrir la page 3' });
  await target.scrollIntoViewIfNeeded();
  const from = await tab(f).getByRole('button', { name: 'Choisir Mouette pour le poser sur une page' }).boundingBox();
  const to = await target.boundingBox();
  await p.page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await p.page.mouse.down();
  for (let i = 1; i <= 8; i++)
    await p.page.mouse.move(
      from.x + ((to.x + to.width / 2 - from.x) * i) / 8,
      from.y + ((to.y + to.height / 2 - from.y) * i) / 8,
    );
  await p.page.mouse.up();
  const track = n => tab(f).locator(`.mph-fz-page[data-slot="${n}"] .mph-fz-amb`).getAttribute('class');
  const spans = await Promise.all([1, 2, 5, 6, 7].map(track));
  const effects = await tab(f)
    .locator('.mph-fz-mark.is-effect')
    .evaluateAll(m => m.map(e => e.ariaLabel));
  check(
    /is-none/.test(spans[0]) &&
      /is-start/.test(spans[1]) &&
      !/is-none|is-silence/.test(spans[2]) &&
      /is-silence/.test(spans[3]) &&
      /is-silence/.test(spans[4]) &&
      (await tab(f).getByRole('button', { name: 'Mouette, bruitage sur la page 3' }).count()) === 1,
    `book: sounds — the frieze: Foret from page 2 to 5, « Silence » from 6, Mouette carried onto page 3 (${spans.join(' | ')}; ${effects.join(', ')})`,
  );
  check(
    (await app.locator('.mph-thumb[data-index="3"] .mph-thumb-dots svg').count()) === 1 &&
      (await app.locator('.mph-thumb[data-index="1"] .mph-thumb-dots svg').count()) === 0,
    'book: sounds — ♪ on a page carrying a sound in the page list',
  );
  await tab(f).getByRole('button', { name: 'Ouvrir la page 4' }).click();
  await app.getByRole('tab', { name: 'Page' }).click();
  check(
    await until(async () =>
      (await app.locator('.mph-page-sounds').innerText()).includes('On entend : Foret (depuis la page 2)'),
    ),
    'book: sounds — the Page tab of page 4: « On entend : Foret (depuis la page 2) »',
  );

  // « Écouter depuis cette page » on page 2: the preview, its audio on the virtual clock
  await f.evaluate(() => localStorage.setItem('slp-book-test', '1'));
  await app.locator('.mph-thumb[data-index="2"]').click();
  await app.locator('.mph-page-sounds').getByRole('button', { name: 'Écouter depuis cette page' }).click();
  await dialog(f).waitFor({ timeout: 15000 });
  await until(() => f.evaluate(() => Boolean(window.__MPH_TEST__?.getAudio())), 15000);
  const go = async position => {
    await f.evaluate(n => window.__MPH_TEST__.goToSpread(n), position);
    await f.evaluate(() => window.__MPH_TEST__.whenIdle());
  };
  const tick = ms => f.evaluate(t => window.__MPH_TEST__.advance(t), ms);
  const heard = want => until(async () => want(await audio(f)), 5000);
  await go(1);
  await tick(2500);
  const s1 = await audio(f);
  await go(2);
  const fx = await heard(a => a.effect !== null || a.waiting.length > 0);
  const forest = await heard(a => a.ambiance !== null);
  const s2 = await audio(f);
  await tick(3000);
  await go(3);
  await tick(2500);
  const s3 = await audio(f);
  await go(4);
  await tick(3000);
  const s4 = await audio(f);
  check(
    s1?.started && s1.ambiance === null && fx && forest && s3.ambiance === s2.ambiance && s4.ambiance === null,
    `book: sounds — the preview plays them in order: nothing on spread 1, Foret and Mouette on 2, Foret on 3, silence on 4 (${JSON.stringify([s1, s2, s3, s4].map(a => a && [a.ambiance, a.effect, a.waiting]))})`,
  );

  // the header's player: the preview's source, after 3 s of sound
  await go(2);
  await tick(2500);
  check(await until(async () => (await phaseOf(f)) === 'player', 12000), 'book: sounds — the header’s player comes');
  await f.locator('.snd-play').hover();
  const row = f.locator('.snd-menu .snd-src').filter({ hasText: 'Ma Petite Histoire' }).first();
  check(
    await until(async () => {
      const t = (await row.count()) ? await row.innerText() : '';
      return t.includes(`Ma Petite Histoire · ${SAMPLE}`) && t.includes('Aperçu · ambiance Foret');
    }, 5000),
    'book: sounds — the header’s player: « Ma Petite Histoire · Pipo le petit nuage », « Aperçu · ambiance Foret »',
  );
  await shot(p.page, '93-book-sound-header');
  // the panel away (its tab hidden): the book pauses; back, it waits for the play button
  const hidden = on =>
    f.evaluate(h => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => h });
      document.dispatchEvent(new Event('visibilitychange'));
    }, on);
  await hidden(true);
  const paused = await until(async () => (await audio(f))?.paused === true, 3000);
  await hidden(false);
  await f.evaluate(() => window.__MPH_TEST__.advance(1000));
  check(
    paused && (await audio(f)).paused === true && !(await audio(f)).audible,
    'book: sounds — the panel away: the preview pauses, and waits for the play button when it comes back (onAway)',
  );
  // the header's « Ce qui joue » closed first (Escape is its own while it is open)
  await dialog(f).locator('.mph-preview-canvas').hover();
  await until(async () => (await f.locator('.snd-menu').count()) === 0, 3000);
  await p.page.keyboard.press('Escape');
  check(
    await until(async () => (await dialog(f).count()) === 0 && (await audio(f)) === null),
    'book: sounds — the preview closed: its audio gone',
  );
  await p.page.close();
  await screens(L);
}

const SIZES = [
  { w: 360, h: 620 },
  { w: 780, h: 620 },
  { w: 1280, h: 620 },
  { w: 780, h: 420, low: true },
];

/** The Sons tab, its frieze in view, in each size and scheme; « Tout voir » once. */
async function screens(L) {
  for (const colors of ['light', 'dark'])
    for (const { w, h, low } of SIZES) {
      const p = await panel(L, { w, h, colors });
      const f = p.frame;
      await openBook(f);
      await openSample(f);
      const app = pane(f);
      if (w < 900) await app.getByRole('button', { name: 'Propriétés' }).click();
      await f.getByRole('tab', { name: 'Sons' }).click();
      await tab(f).locator('.mph-frieze').scrollIntoViewIfNeeded();
      await p.page.mouse.move(5, 5);
      const name = `93-book-sounds-${w}${low ? `x${h}` : ''}-${colors}`;
      await shot(p.page, name);
      if (w === 780 && !low) {
        await tab(f).getByRole('button', { name: 'Tout voir' }).click();
        await shot(p.page, `${name}-all`);
      }
      await p.page.close();
    }
  check(true, 'book: sounds — the Sons tab in light and dark, at 360, 780 and 1280 px, and in a low panel');
}
