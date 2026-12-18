// The page's button over the editor « Page 3 ▾ » shown bare — no glass frame around it, the button
// its own glass —, kept in a narrow panel (360 px, where the Dessin hides its title), its menu scrolled to its last
// entry in a low panel (360 × 420). Light and dark, 780 and 360 px. Its place: above the tool bar as in a wide
// panel while the height allows (360 × 620), right of it only when the height is short (360 × 420), never under the
// top bar's buttons; there, the tool bar rises into the top row the button left (no empty strip above it), and
// at both heights the column ends above the colours.
import { check, shot, until } from '../lib.mjs';
import { BOOKS } from './home.mjs';
import { EDITOR_LOAD, openBook, pane, panel } from './setup.mjs';

const title = app => app.locator('.draw-title.is-menu');

/** Where the page's button is: above the tools (`above`), right of them (`beside`), or elsewhere; clear of the top
 *  bar's buttons. */
const placeOf = app =>
  app.locator('.draw-editor').evaluate(ed => {
    const box = sel => ed.querySelector(sel).getBoundingClientRect();
    const [t, tools, top, bottom] = [
      box('.draw-title.is-menu'),
      box('.draw-tools'),
      box('.draw-top'),
      box('.draw-bottom'),
    ];
    const above = t.bottom <= tools.top && Math.abs(t.left - tools.left) <= 2;
    const beside = t.left >= tools.right && t.top < tools.bottom && t.bottom > tools.top;
    const clear = t.right <= top.left || t.top >= top.bottom;
    return {
      place: above ? 'above' : beside ? 'beside' : 'elsewhere',
      clear,
      short: ed.classList.contains('is-short'),
      // beside the title, the tools start in the top row, as high as the top bar's buttons (no empty strip
      // above them); above or beside it, the column ends above the colours
      risen: Math.abs(tools.top - top.top) <= 1,
      overColours: tools.bottom > bottom.top - 1,
    };
  });

async function openStudio(L, size) {
  const p = await panel(L, size);
  const app = pane(p.frame);
  await openBook(p.frame);
  const card = app.locator('.mph-book-open', { hasText: BOOKS[0] });
  if (await card.count()) await card.click();
  await app.locator('.mph-studio .draw-editor').waitFor({ timeout: EDITOR_LOAD });
  await p.page.mouse.move(5, 5);
  return { ...p, app };
}

export async function titleMenu(L) {
  for (const colors of ['light', 'dark'])
    for (const w of [780, 360]) {
      const p = await openStudio(L, { w, h: 620, colors });
      const t = title(p.app);
      const shown = await until(async () => (await t.count()) === 1 && (await t.isVisible()), 8000);
      const bare = await t
        .evaluate(el => getComputedStyle(el).backgroundColor === 'rgba(0, 0, 0, 0)')
        .catch(() => false);
      const button = t.getByRole('button');
      check(
        shown && bare && (await button.count()) === 1 && (await button.isVisible()),
        `book studio (${w} px, ${colors}): the page’s button over the editor, shown bare (no frame), kept when narrow`,
      );
      await shot(p.page, `title-menu-after-title-${colors}-${w}`);
      if (w === 360) {
        const at = await placeOf(p.app);
        check(
          at.place === 'above' && at.clear && !at.short && !at.overColours,
          `book studio (360 × 620, ${colors}): the page’s button above the tool bar, as wide — the height allows it (${JSON.stringify(at)})`,
        );
        await shot(p.page, `title-menu-after-h620-${colors}-360`);
      }
      await p.page.close();
    }
  for (const colors of ['light', 'dark']) {
    const p = await openStudio(L, { w: 360, h: 420, colors });
    await until(async () => (await title(p.app).count()) === 1);
    // the tool column measured again once risen (one more tool in it)
    await until(async () => (await placeOf(p.app)).risen, 3000);
    const at = await placeOf(p.app);
    check(
      at.place === 'beside' && at.clear && at.short && at.risen && !at.overColours,
      `book studio (360 × 420, ${colors}): the height short, the page’s button right of the tool bar, the tools risen into the top row — no empty strip above them, none over the colours (${JSON.stringify(at)})`,
    );
    await shot(p.page, `title-menu-after-h420-${colors}-360`);
    await p.page.close();
  }

  // a low and narrow panel: the menu goes to its end
  const p = await openStudio(L, { w: 360, h: 420 });
  await title(p.app).getByRole('button').click();
  const menu = p.frame.getByRole('menu', { name: /^Menu de / });
  await menu.waitFor({ timeout: 5000 });
  // its own list scrolled to its end (never an ancestor): the last entry is there, under the pointer
  const seen = await menu.evaluate(el => {
    const view = el.querySelector('.scroll-area-view') ?? el;
    view.scrollTop = view.scrollHeight;
    const items = el.querySelectorAll('[role^="menuitem"]');
    const last = items[items.length - 1];
    const r = last.getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return {
      text: last.textContent,
      bottom: Math.round(r.bottom),
      room: innerHeight,
      hit: !!hit && last.contains(hit),
    };
  });
  check(
    seen.hit && seen.bottom <= seen.room,
    `book studio (360 × 420): the page’s menu scrolls to its last entry (${JSON.stringify(seen)})`,
  );
  await shot(p.page, 'title-menu-after-menu-light-360x420');
  await p.page.close();
}
