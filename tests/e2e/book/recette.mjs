// What the acceptance run found (openspec add-book-app, task 7.11; TESTS.md « La chasse aux trous des interfaces »),
// each checked here: « Nouveau livre » with « Créer » in view in a low panel; a title and an author of 120 characters
// without a space on the home, nothing wider than the panel; the sample book's thumbnails made though its pages were
// never written; a sound dragged over the page says « Dépose ton son », never the editor's « Dépose ton image »; the
// pages' grid closed by Échap, the studio left open; in a 360 × 420 panel the editor's « ⋯ » in reach, the tools it
// has no room for in it; the site archive said to need hosting.
import { check, shot, until } from '../lib.mjs';
import { overflows } from '../page.mjs';
import { chooseOutput, openFinish } from './outputs.mjs';
import { openSample, SAMPLE } from './preview.mjs';
import { back, create, newBookWindow, openBook, pane, panel } from './setup.mjs';

const LONG = 'Anticonstitutionnellement'.repeat(5).slice(0, 120);

/** Whether `el` is wholly inside the panel's frame. */
const inView = el =>
  el.evaluate(e => {
    const r = e.getBoundingClientRect();
    return r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight && r.right <= innerWidth;
  });

async function newBook(L) {
  const p = await panel(L, { w: 780, h: 420 });
  await openBook(p.frame);
  const app = pane(p.frame);
  if (await app.locator('.mph-studio').count()) {
    await app.getByRole('button', { name: 'Retour' }).click();
    await app.locator('.mph-home').waitFor({ timeout: 10000 });
  }
  const dialog = await newBookWindow(p.frame);
  check(
    await inView(dialog.getByRole('button', { name: 'Créer' })),
    'book recette: « Nouveau livre » in a 780 × 420 panel — « Créer » in view',
  );
  await dialog.getByRole('textbox', { name: /^Auteur/ }).fill(LONG);
  await create(p.frame, dialog, LONG);
  await back(p.frame, LONG);
  const out = await overflows(p.frame, '.app-pane[data-app="book"]');
  check(
    out.length === 0,
    `book recette: a title and an author of 120 characters on the home — nothing wider than the panel${out.length ? ` (${out.join(', ')})` : ''}`,
  );
  await p.page.close();
}

/** A file of `type` dragged over the page's editor: the hints shown while it is over (then it leaves). */
async function dragOver(f, type, name) {
  const send = kind =>
    f.evaluate(
      ([k, t, n]) => {
        const stage = document.querySelector('.mph-editor-pane .draw-stage');
        const dt = new DataTransfer();
        dt.items.add(new File([new Uint8Array(64)], n, { type: t }));
        stage.dispatchEvent(new DragEvent(k, { dataTransfer: dt, bubbles: true, cancelable: true }));
      },
      [kind, type, name],
    );
  const hints = () => f.locator('.is-drop > .drop-hint').allInnerTexts();
  await send('dragenter');
  await send('dragover');
  await until(async () => (await hints()).length > 0, 2000);
  const shown = (await hints()).map(h => h.trim());
  await send('dragleave');
  await until(async () => (await hints()).length === 0, 2000);
  return shown;
}

async function sample(L) {
  const p = await panel(L, { w: 780, h: 620 });
  const f = p.frame;
  await openBook(f);
  await openSample(f);
  const app = pane(f);
  const thumbs = app.locator('.mph-pages .mph-thumb');
  const n = await thumbs.count();
  check(
    await until(async () => (await app.locator('.mph-pages .mph-thumb img').count()) === n, 30000),
    `book recette: the sample book's ${n} thumbnails made, its pages never written`,
  );
  const sound = await dragOver(f, 'audio/mpeg', 'mouette.mp3');
  const image = await dragOver(f, 'image/png', 'chat.png');
  check(
    sound.join() === 'Dépose ton son' && image.join() === 'Dépose ton image',
    `book recette: dragged over the page, a sound says « Dépose ton son », an image « Dépose ton image » (${sound} | ${image})`,
  );
  await app.getByRole('button', { name: 'Toutes les pages' }).click();
  const grid = app.locator('.mph-pages.is-grid');
  await grid.waitFor({ timeout: 5000 });
  // the pointer off « ⊞ »: its tip shown under it would take the first Échap (the tip's own rule)
  await grid.hover({ position: { x: 10, y: 10 } });
  await until(async () => (await f.locator('.tip[role="tooltip"]:visible').count()) === 0, 2000);
  await p.page.keyboard.press('Escape');
  const closed = await until(async () => (await grid.count()) === 0);
  const studio = await app.locator('.mph-studio').count();
  check(
    closed && studio === 1,
    `book recette: « ⊞ » then Échap — the grid closed, the studio still open (${closed}, ${studio})`,
  );
  await p.page.close();
}

/** Whether `el`'s middle is `el` itself (nothing drawn over it). */
const onTop = el =>
  el.evaluate(e => {
    const r = e.getBoundingClientRect();
    return e.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
  });

async function lowTools(L) {
  const p = await panel(L, { w: 360, h: 420 });
  await openBook(p.frame);
  await openSample(p.frame);
  const more = pane(p.frame).getByRole('button', { name: 'Plus d’outils' });
  check(
    (await inView(more)) && (await onTop(more)),
    'book recette: at 360 × 420 the editor’s « Plus d’outils » in reach, above the colours',
  );
  // the tools in the column (« Gomme (E) »), then those the menu holds: each in one place only
  const shown = (
    await pane(p.frame)
      .locator('.draw-tools')
      .getByRole('button')
      .evaluateAll(bs => bs.map(b => (b.getAttribute('aria-label') ?? '').replace(/ \(.*\)$/, '')))
  ).filter(n => n && n !== 'Plus d’outils');
  await more.click();
  const menu = (await p.frame.getByRole('menu').innerText()).replace(/\s+/g, ' ');
  check(
    /Texte/.test(menu) && shown.length >= 4 && !shown.some(n => menu.includes(n)),
    `book recette: at 360 × 420 the tools without room in « Plus d’outils », none twice (${shown.join(', ')} | ${menu})`,
  );
  await shot(p.page, '97-book-recette-low-tools');
  await p.page.keyboard.press('Escape');
  await p.page.close();
}

async function siteArchive(L) {
  const p = await panel(L, { w: 780, h: 720 });
  await openBook(p.frame);
  await openSample(p.frame);
  const win = await openFinish(p.frame, SAMPLE);
  await win.getByRole('button', { name: 'Suivant' }).click();
  await chooseOutput(win, 'Télécharger le livre \\(HTML\\)');
  await win.getByRole('button', { name: 'Archive site web' }).click();
  check(
    await until(async () => /qu’une fois en ligne/.test(await win.innerText())),
    'book recette: « Archive site web » — said to open only once hosted',
  );
  // the app left on its home for the steps after
  await p.page.keyboard.press('Escape');
  await win.waitFor({ state: 'detached', timeout: 5000 });
  await back(p.frame, SAMPLE);
  await p.page.close();
}

export async function recette(L) {
  await newBook(L);
  await sample(L);
  await lowTools(L);
  await siteArchive(L);
}
