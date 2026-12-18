// Changing page never moves the studio: in a panel of 780 and of 360 px, the page changed again and again by
// « ‹ › », the strip of pages, the keyboard (PageDown) and the frieze of the Sons tab — only the strip and the frieze
// scroll, never the studio around them, the panel's document or the page the panel is in. The page open kept in view
// scrolled the studio's body (which hides its overflow: the closed drawer of the properties) as soon as the strip had
// no more room to centre it, more and more to the left with each page.
import { check, shot, until } from '../lib.mjs';
import { BOOKS } from './home.mjs';
import { EDITOR_LOAD, openBook, pane, panel } from './setup.mjs';

/** What moved: every element of the panel scrolled sideways but the scrolling areas themselves, the app's pane moved
 *  from its place, the panel's document or the page around it scrolled, the panel itself moved. */
async function offsets(p, start) {
  const inner = await p.frame.evaluate(() => {
    const moved = [];
    for (const el of document.querySelectorAll('*'))
      if (el.scrollLeft !== 0 && !el.classList.contains('scroll-area-view'))
        moved.push(`${el.tagName.toLowerCase()}.${[...el.classList].join('.')} ${el.scrollLeft}`);
    const app = document.querySelector('.app-pane[data-app="book"]').getBoundingClientRect();
    const studio = document.querySelector('.mph-studio').getBoundingClientRect();
    return { moved, app: app.left, studio: studio.left, doc: document.scrollingElement.scrollLeft, x: scrollX };
  });
  // the panel (its frame is in a closed shadow root: its host element, <slp-panel>)
  const box = await p.page.locator('slp-panel').first().boundingBox();
  const outer = { x: await p.page.evaluate(() => scrollX), frame: box && Math.round(box.x) };
  const now = { ...inner, outer };
  const still =
    inner.moved.length === 0 &&
    inner.doc === 0 &&
    inner.x === 0 &&
    outer.x === 0 &&
    (!start || (inner.app === start.app && inner.studio === start.studio && outer.frame === start.outer.frame));
  return { now, still };
}

const nav = app => app.locator('.mph-page-nav-label').innerText();

/** Back on the front cover (« ‹ » until it can't). */
async function toFirst(app) {
  const prev = app.getByRole('button', { name: 'Page précédente' });
  while (!(await prev.isDisabled())) await prev.click();
}

export async function noShift(L) {
  for (const w of [780, 360]) {
    const p = await panel(L, { w, h: 620 });
    const f = p.frame,
      app = pane(f);
    await openBook(f);
    const card = app.locator('.mph-book-open', { hasText: BOOKS[0] });
    if (await card.count()) await card.click();
    await app.locator('.mph-studio .draw-editor').waitFor({ timeout: EDITOR_LOAD });
    await p.page.mouse.move(5, 5);
    const { now: start } = await offsets(p, null);
    const total = await app.locator('.mph-pages.is-strip .mph-thumb').count();
    const report = async (how, ok) => {
      const { now, still } = await offsets(p, start);
      check(
        ok && still,
        `book studio (${w} px): ${how} — the studio never moves, only the strip scrolls (${JSON.stringify(now)})`,
      );
    };

    // « › » to the back cover, then « ‹ » back
    const next = app.getByRole('button', { name: 'Page suivante' });
    let steps = 0;
    while (!(await next.isDisabled())) {
      await next.click();
      steps++;
    }
    await report(`« › » ${steps} times, to C4`, /C4/.test(await nav(app)));
    await shot(p.page, `shift-after-strip-light-${w}`);
    await toFirst(app);
    await report('« ‹ » back to C1', /C1/.test(await nav(app)));

    // each page of the strip in turn
    for (let i = 1; i < total; i++) await app.locator(`.mph-pages.is-strip .mph-thumb[data-index="${i}"]`).click();
    await report(`the strip, its ${total - 1} pages one after the other`, /C4/.test(await nav(app)));
    await toFirst(app);

    // the keyboard: PageDown from the page
    await app
      .locator('.mph-editor-pane')
      .click({ position: { x: 5, y: 5 } })
      .catch(() => {});
    for (let i = 1; i < total; i++) await p.page.keyboard.press('PageDown');
    await report('PageDown to the end', await until(async () => /C4/.test(await nav(app))));
    await toFirst(app);

    // the frieze of the Sons tab, in the drawer of the properties
    await app.getByRole('button', { name: 'Propriétés' }).click();
    await f.getByRole('tab', { name: 'Sons' }).click();
    const frieze = app.locator('.mph-sounds-tab .mph-fz-thumb');
    await frieze.first().waitFor({ timeout: 8000 });
    const n = await frieze.count();
    for (let i = 1; i < n; i++) await frieze.nth(i).click();
    await report(`the frieze, its ${n - 1} pages one after the other`, /C4/.test(await nav(app)));
    await p.page.close();
  }
}
