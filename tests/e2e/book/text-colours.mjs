// The text's caret and colours in a book's page editor (openspec add-book-app, « Boîte d'écriture »), at 780 and 360
// px, in both themes of the app and both tones of the glass: the caret the box draws is seen at the page's zoom (2 px
// on the screen, the browser's own transparent), in the text's colour at the caret; « Couleur du texte » shows that
// colour under its icon; its window is on the surface of the glass's tone, every text and icon in it readable
// (../contrast.mjs); a colour of the palette chosen, typed: the caret and the button take it. The shots `text-colours-caret-*`,
// `text-colours-button-*`, `text-colours-panel-*`.
import { check, shot, until } from '../lib.mjs';
import { lowContrast, sayLow, settled } from '../contrast.mjs';
import { setTone } from './page-editor.mjs';
import { create, newBookWindow, openBook, pane, panel, toHome } from './setup.mjs';

const TONES = ['frost', 'dark'];

/** The caret drawn by the box, the browser's, and the text's colour at the caret (the element the selection is in). */
const caretOf = box =>
  box.evaluate(root => {
    const c = root.closest('.rt-box')?.querySelector('.rt-caret');
    const r = c && !c.hidden ? c.getBoundingClientRect() : null;
    const node = getSelection()?.focusNode;
    const at = node?.nodeType === Node.TEXT_NODE ? node.parentElement : node;
    return {
      native: getComputedStyle(root).caretColor,
      drawn: r && { w: r.width, h: r.height, colour: getComputedStyle(c).backgroundColor },
      text: at instanceof Element ? getComputedStyle(at).color : null,
    };
  });

/** The colour bar of « Couleur du texte ». */
const barOf = app =>
  app
    .getByRole('button', { name: 'Couleur du texte' })
    .locator('.icon-btn-swatch')
    .evaluate(b => getComputedStyle(b).backgroundColor);

/** The caret drawn, readable, in the text's colour: a check for `where`. */
async function caret(p, box, where) {
  await box.focus();
  await p.page.keyboard.press('End');
  const ok = c => c.drawn && c.drawn.w >= 1.5 && c.drawn.w <= 2.5 && c.drawn.h >= 6 && c.drawn.colour === c.text;
  const seen = await until(async () => ok(await caretOf(box)), 3000);
  const c = await caretOf(box);
  check(
    seen && c.native === 'rgba(0, 0, 0, 0)',
    `book text colours: ${where} — the caret drawn 2 px wide at the page's zoom, in the text's colour (${JSON.stringify(c)})`,
  );
  return c;
}

/** A text page written in a `w` px panel in `colors`; each tone: the caret, the button, the window. */
async function colours(L, w, colors) {
  const p = await panel(L, { w, h: 620, colors });
  await openBook(p.frame);
  const app = pane(p.frame);
  await toHome(p.frame);
  await create(p.frame, await newBookWindow(p.frame), `Les couleurs du texte ${w} ${colors}`);
  await app
    .getByRole('button', { name: /^(Page|Ajouter une page)$/ })
    .first()
    .click();
  await p.frame.getByRole('menuitem', { name: 'Page texte' }).first().click();
  const box = app.locator('.draw-rich-box .ProseMirror');
  await box.waitFor({ timeout: 10000 });
  await box.focus();
  await p.page.keyboard.type('Il était une fois');
  for (const tone of TONES) {
    const where = `${w} px, ${colors}, ${tone}`;
    await setTone(app, tone);
    const c = await caret(p, box, where);
    check((await barOf(app)) === c.text, `book text colours: ${where} — « Couleur du texte » shows the text's colour`);
    await settled(p.frame);
    await shot(p.page, `text-colours-caret-${tone}-${colors}-${w}`);

    await app.getByRole('button', { name: 'Couleur du texte' }).click();
    const win = p.frame.getByRole('dialog', { name: 'Couleur du texte' });
    await win.waitFor({ timeout: 5000 });
    const surface = await win.evaluate(d => [getComputedStyle(d).backgroundColor, d.classList.contains('glass-tone')]);
    const low = await lowContrast(p.frame, '.rt-colour');
    check(
      surface[1] && !/^rgba\(.*, 0\)$|transparent/.test(surface[0]) && low.length === 0,
      `book text colours: ${where} — the colour's window on the glass tone's surface (${surface[0]}), readable (${low.length ? sayLow(low) : 'every text and icon'})`,
    );
    await shot(p.page, `text-colours-panel-${tone}-${colors}-${w}`);
    if (tone !== TONES[0]) {
      await p.page.keyboard.press('Escape');
      await until(async () => (await win.count()) === 0, 3000);
      continue;
    }
    // a colour of the palette (its red) chosen, then typed: the caret and the button take it
    const red = win.locator('.rt-swatch').nth(3);
    const hex = await red.getAttribute('aria-label');
    await red.click();
    await until(async () => (await win.count()) === 0, 3000);
    // the window gives the focus back to the text a frame later: the keys wait for it (a slow machine types before)
    await until(() => box.evaluate(e => e.contains(document.activeElement)), 5000);
    await p.page.keyboard.type(' rouge');
    const after = await caret(p, box, `${where}, ${hex} chosen`);
    const rgb = await p.frame.evaluate(h => {
      const s = document.createElement('i').style;
      s.color = h;
      return s.color;
    }, hex);
    check(
      after.text === rgb && (await barOf(app)) === rgb,
      `book text colours: ${where} — ${hex} chosen: the text typed, the caret and « Couleur du texte » in it (${after.text}, ${await barOf(app)})`,
    );
    await shot(p.page, `text-colours-button-${tone}-${colors}-${w}`);
  }
  await app.getByRole('button', { name: 'Terminé' }).click();
  await until(async () => (await app.locator('.draw-rich-box').count()) === 0, 8000);
  await p.page.close();
}

export async function textColours(L) {
  for (const w of [780, 360]) for (const colors of ['light', 'dark']) await colours(L, w, colors);
}
