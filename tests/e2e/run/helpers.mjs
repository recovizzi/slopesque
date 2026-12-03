// Helpers shared by the steps of the end-to-end run: a generated picture, a message sent, a file chosen in the chat menu,
// the library's tooltip read, the chat's bottom, a second panel at 360 px, what overflows a narrow panel.
import { check, until } from '../lib.mjs';
import { fieldState, fieldValue } from '../field.mjs';

export const png = async (frame, w, h, color) =>
  Buffer.from(
    await frame.evaluate(
      ([w, h, color]) => {
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const x = c.getContext('2d');
        x.fillStyle = color;
        x.fillRect(0, 0, w, h);
        x.fillStyle = '#fff';
        x.beginPath();
        x.arc(w / 2, h / 2, Math.min(w, h) / 3, 0, 7);
        x.fill();
        return c.toDataURL('image/png').split(',')[1];
      },
      [w, h, color],
    ),
    'base64',
  );
export const say = async (frame, text) => {
  await frame.locator('[data-name="text"]').fill(text);
  await frame.locator('[data-name="text"]').press('Enter');
};
export const chooseFile = async (frame, name, buffer) => {
  await frame.locator('[aria-label="Fichier, sticker, GIF, emoji"]').click();
  const [chooser] = await Promise.all([
    frame.page().waitForEvent('filechooser'),
    frame.getByRole('menuitem', { name: 'Fichier' }).click(),
  ]);
  await chooser.setFiles({ name, mimeType: 'image/png', buffer });
  await frame.locator('.chat-panel.upload .upload-choice').waitFor();
};
/** The library's tooltip (HoverTip) in `frame`: its text and whether it sits inside the panel, or null while hidden. */
export const tipOf = frame =>
  frame.locator('body > .tip').evaluate(t => {
    if (t.hidden) return null;
    const r = t.getBoundingClientRect();
    // drawn over what lies under it (a menu, a window): at its centre, the tip itself is what is hit (made hit-testable
    // for the measure only)
    t.style.pointerEvents = 'auto';
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    t.style.pointerEvents = '';
    return {
      text: t.textContent,
      inside: r.left >= 0 && r.right <= innerWidth && r.top >= 0,
      over: !!hit && t.contains(hit),
      width: innerWidth,
    };
  });
/** Waits for the tooltip that says what `ok(text)` accepts; the last one seen (null: none). */
export async function tipSaying(frame, ok, ms) {
  let seen = null;
  await until(async () => ok((seen = await tipOf(frame))?.text ?? ''), ms);
  return seen;
}
/** The chat list holding `msg` is at its very bottom, its last line whole. */
export const atBottom = msg =>
  msg.evaluate(li => {
    const ul = li.closest('ul.chat'),
      last = ul.lastElementChild.getBoundingClientRect(),
      box = ul.getBoundingClientRect();
    return ul.scrollHeight - ul.scrollTop - ul.clientHeight <= 1 && last.bottom <= box.bottom + 1;
  });
/** The chat list holding `msg` scrolled to its bottom, as a reader would. */
export const toBottom = msg =>
  msg.evaluate(li => {
    const ul = li.closest('ul.chat');
    ul.scrollTop = ul.scrollHeight;
  });
/** A second panel of the player `P`, 360 px wide, its chat shown; its usual panel, hidden meanwhile, stays as it is. */
export async function smallPanel(P) {
  const small = await P.open({ w: 360, h: 620 });
  await small.frame.locator('.chat-stage .chat').waitFor({ timeout: 15000 });
  check((await small.frame.evaluate(() => innerWidth)) === 360, 'a second panel, 360 px wide');
  return small;
}
/** The small panel closed, the usual one `p` in front again. */
export async function closeSmall(small, p) {
  await small.page.close();
  await p.page.bringToFront();
}
/** What reaches past the panel's width in `frame`: the page wider than the panel, the box `sel` (the stage) scrolled
 *  sideways, each element of it beyond its sides (unless a box inside it clips it: a line cut with « … »). [] when
 *  nothing does. */
export const overflows = (frame, sel = '.stage') =>
  frame.evaluate(sel => {
    const out = [],
      page = document.documentElement,
      box = document.querySelector(sel);
    if (page.scrollWidth > page.clientWidth) out.push(`the page: ${page.scrollWidth} > ${page.clientWidth} px`);
    if (!box) return out;
    if (box.scrollWidth > box.clientWidth) out.push(`${sel}: ${box.scrollWidth} > ${box.clientWidth} px`);
    const r = box.getBoundingClientRect();
    const clipped = e => {
      for (let p = e.parentElement; p && p !== box; p = p.parentElement)
        if (getComputedStyle(p).overflowX !== 'visible') return true;
      return false;
    };
    for (const e of box.querySelectorAll('*')) {
      const b = e.getBoundingClientRect();
      if (b.width && (b.left < r.left - 1 || b.right > r.right + 1) && !clipped(e))
        out.push(`${e.tagName.toLowerCase()}.${e.classList[0] ?? ''} ${Math.round(b.left)}..${Math.round(b.right)}`);
    }
    return out;
  }, sel);
/** The element is whole inside the panel's width, and seen (not hidden, not of zero size). */
export const inside = el =>
  el.evaluate(e => {
    const b = e.getBoundingClientRect();
    return b.width > 0 && b.height > 0 && b.left >= 0 && b.right <= innerWidth;
  });
/** The page `p` in the colour scheme `colorScheme` (light, dark), once its panel follows. */
export async function scheme(p, colorScheme) {
  await p.page.emulateMedia({ colorScheme });
  const dark = colorScheme === 'dark';
  return until(async () => (await p.frame.evaluate(() => matchMedia('(prefers-color-scheme: dark)').matches)) === dark);
}
/** A suggestion taken in `field` (Tab or Entrée): its value is `value` and the caret after it, once the frame where the
 *  composer puts the caret back has run (requestAnimationFrame: a key typed before it lands where the caret was put). */
export const taken = (field, value) =>
  until(async () => {
    const s = await fieldState(field);
    return s.value === value && s.caret === value.length;
  });
/** In `frame`, the player mentions `name` (« @ » and its first letters, the suggestion taken by Tab) then writes `rest`;
 *  sent again while the server refuses it for its rate (« Doucement : trop de messages. »). True once he sees it. */
export async function mention(frame, name, rest) {
  const field = frame.locator('[data-name="text"]');
  await field.fill(`@${name.slice(0, 2)}`);
  const first = frame.locator('.emoji-suggest li').first();
  await until(async () => ((await first.textContent().catch(() => '')) ?? '').includes(`@${name}`));
  await field.press('Tab');
  // typed once the name is written and the caret after it (a key sent earlier lands where the caret was)
  await taken(field, `@${name} `);
  await field.pressSequentially(rest);
  await field.press('Enter');
  let tried = Date.now();
  return until(async () => {
    if ((await frame.locator('.msg', { hasText: rest }).count()) > 0) return true;
    if (Date.now() - tried > 1500 && (await fieldValue(field)).endsWith(rest)) {
      tried = Date.now();
      await field.press('Enter');
    }
    return false;
  }, 30000);
}
