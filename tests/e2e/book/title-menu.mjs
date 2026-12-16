// The page's button over the editor (R1-01, Q6-01 B): « Page 3 ▾ » shown bare — no glass frame around it, the button
// its own glass —, kept in a narrow panel (360 px, where the Dessin hides its title), its menu scrolled to its last
// entry in a low panel (360 × 420). Light and dark, 780 and 360 px.
import { check, shot, until } from '../lib.mjs';
import { BOOKS } from './home.mjs';
import { openBook, pane, panel } from './setup.mjs';

const title = app => app.locator('.draw-title.is-menu');

async function openStudio(L, size) {
  const p = await panel(L, size);
  const app = pane(p.frame);
  await openBook(p.frame);
  const card = app.locator('.mph-book-open', { hasText: BOOKS[0] });
  if (await card.count()) await card.click();
  await app.locator('.mph-studio .draw-editor').waitFor({ timeout: 20000 });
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
      await shot(p.page, `R1-01-after-title-${colors}-${w}`);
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
  await shot(p.page, 'R1-01-after-menu-light-360x420');
  await p.page.close();
}
