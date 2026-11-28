// Helpers shared by the steps of the end-to-end run: a generated picture, a message sent, a file chosen in the chat menu,
// the library's tooltip read, the chat's bottom, a second panel at 360 px.
import { check, until } from '../lib.mjs';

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
  await frame.locator('[name="text"]').fill(text);
  await frame.locator('[name="text"]').press('Enter');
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
    return { text: t.textContent, inside: r.left >= 0 && r.right <= innerWidth && r.top >= 0, width: innerWidth };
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
