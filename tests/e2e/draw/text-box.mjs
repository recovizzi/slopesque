// Texte's text box (spec « Texte et polices »): a drag with Texte draws a box whose text wraps in it; typed until it
// is full, its text shrinks to fit and the box says so under it (« Taille réduite à N % pour tenir. »), its size in
// points unchanged; the box widened by its side handle, the text wraps again, never scaled (the size the same, less
// reduced); « Accepter la taille réduite » makes the fitted size the text's own (the note gone, the size smaller),
// undone at once by Ctrl+Z. Then the same box in 780 and 360 px panels, light and dark, for the captures.
import { check, shot, until } from '../lib.mjs';
import { inside, scheme } from '../page.mjs';
import { blank, boardArea, centre, drag, layerNames, openApp, tool, toHome } from './setup.mjs';

const WORDS = 'Il était une fois une petite fille qui aimait les histoires du soir. ';
const fitNote = app => app.locator('.draw-fit-note');
/** The note's percentage (null: no note). */
const reduced = async app => {
  if (!(await fitNote(app).count())) return null;
  const m = /(\d+) %/.exec(await fitNote(app).innerText());
  return m ? Number(m[1]) : null;
};
const sizeOf = async app => Number(await app.getByRole('slider', { name: 'Taille' }).inputValue());

/** A box drawn from `a` to `b` (page px) with Texte, `text` typed in it, the writing ended (the box chosen). */
async function writeBox(p, app, a, b, text) {
  await tool(app, 'Texte').click();
  await drag(p, [a, b], { steps: 8 });
  await until(() => p.frame.evaluate(() => document.activeElement?.tagName === 'TEXTAREA'), 5000);
  await p.page.keyboard.type(text);
  await p.page.keyboard.press('Escape');
}

export async function textBox(p) {
  const app = await blank(p);
  const c = await centre(boardArea(app));
  const a = { x: c.x - 150, y: c.y - 60 },
    b = { x: c.x + 50, y: c.y + 20 };
  await writeBox(p, app, a, b, WORDS.repeat(2));
  check(
    await until(async () => (await layerNames(app))[0] === 'Texte 1'),
    'draw: Texte — a drag draws a text box, written then added',
  );
  check(
    await until(async () => ((await reduced(app)) ?? 100) < 100, 5000),
    `draw: Texte — the full box shrinks its text and says so under it (${await reduced(app)} %)`,
  );
  const first = await reduced(app);
  check((await sizeOf(app)) === 48, `draw: Texte — the box's size still 48 pt (${await sizeOf(app)})`);
  const note = await fitNote(app).boundingBox();
  check(
    note && note.y >= b.y - 2 && note.width >= 200,
    `draw: Texte — the note under the box, readable (${JSON.stringify(note)})`,
  );
  await shot(p.page, '73d-draw-text-box');
  // widened by its right handle (Sélection): wrapped again, the size the same
  await tool(app, 'Sélection').click();
  const mid = (a.y + b.y) / 2;
  await drag(p, [
    { x: b.x + 2, y: mid },
    { x: b.x + 160, y: mid },
  ]);
  check(
    await until(async () => ((await reduced(app)) ?? 100) > first, 5000),
    `draw: Texte — the box widened, its text less reduced (${first} → ${await reduced(app)} %)`,
  );
  await tool(app, 'Texte').click(); // its options show the chosen text's size
  check((await sizeOf(app)) === 48, `draw: Texte — resizing never scales the text (${await sizeOf(app)} pt)`);
  await writeMore(p, app, a, b);
  await fitNote(app).getByRole('button', { name: 'Accepter la taille réduite' }).click();
  check(
    await until(async () => (await fitNote(app).count()) === 0, 5000),
    'draw: « Accepter la taille réduite » — the note gone',
  );
  const kept = await sizeOf(app);
  check(kept < 48, `draw: « Accepter la taille réduite » — the fitted size the text's own (${kept} pt)`);
  // the button left with its note and dropped the focus: the editor takes it back a frame later, so the key waits
  // for it (a slow machine presses before that frame)
  await until(() => p.frame.evaluate(() => document.activeElement?.closest('.draw-editor') != null));
  await p.page.keyboard.press('Control+z');
  check(
    await until(async () => (await sizeOf(app)) === 48 && (await reduced(app)) !== null, 5000),
    'draw: « Accepter la taille réduite » undone at once (48 pt, the note back)',
  );
  await toHome(p);
}

/** More words in the box chosen, until it is full again. */
async function writeMore(p, app, a, b) {
  for (let i = 0; i < 6 && !(await until(async () => (await reduced(app)) !== null, 1500)); i++) {
    await tool(app, 'Texte').click();
    await p.page.mouse.click((a.x + b.x) / 2, (a.y + b.y) / 2);
    await until(() => p.frame.evaluate(() => document.activeElement?.tagName === 'TEXTAREA'), 5000);
    await p.page.keyboard.press('Control+End');
    await p.page.keyboard.type(WORDS.repeat(2));
    await p.page.keyboard.press('Escape');
  }
}

/** The box in a `w` px panel, light or dark: the captures of the box and of its note. */
export async function textBoxShots(L) {
  for (const w of [780, 360])
    for (const colors of ['light', 'dark']) {
      const p = await L.open({ w, h: 620 });
      await scheme(p, colors);
      await openApp(p.frame);
      const app = await blank(p);
      const c = await centre(boardArea(app));
      const half = Math.min(120, w / 2 - 40);
      const a = { x: c.x - half, y: c.y - 50 },
        b = { x: c.x + half, y: c.y + 20 };
      await writeBox(p, app, a, b, WORDS.repeat(2));
      await writeMore(p, app, a, b);
      check(
        await until(async () => (await reduced(app)) !== null, 5000),
        `draw: Texte — ${w} px ${colors}: the full box's note shown`,
      );
      check(await inside(fitNote(app)), `draw: Texte — ${w} px ${colors}: the note inside the panel`);
      await shot(p.page, `draw-text-box-fit-note-${colors}-${w}`);
      await p.page.close();
    }
}
