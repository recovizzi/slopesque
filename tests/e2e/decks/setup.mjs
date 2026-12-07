// The steps the Paquets de cartes run shares: the app opened, the shots in light and dark.
import { shot, until } from '../lib.mjs';
import { launch } from '../apps.mjs';
import { scheme } from '../page.mjs';

export const pane = frame => frame.locator('.app-pane[data-app="decks"]');
/** The app opened from the launcher, or brought back from the rail when it is already open. */
export async function openApp(frame) {
  await launch(frame, 'Paquets de cartes');
  await pane(frame).locator('.dk-app').waitFor();
}
/** The shot in light then dark. */
export async function both(p, name) {
  await p.page.mouse.move(0, 0);
  await shot(p.page, name);
  await scheme(p, 'dark');
  await shot(p.page, `${name}-dark`);
  await scheme(p, 'light');
}

/** The same screens at 360 px: a second panel of the player, `go` brings each one (its name), shot light and dark. */
export async function narrow(P, steps) {
  const small = await P.open({ w: 360, h: 620 });
  const p = { ...P, page: small.page, frame: small.frame };
  for (const [name, go] of steps) {
    await go(small.frame);
    await small.page.waitForTimeout(400);
    await both(p, `${name}-360`);
  }
  await small.page.close();
}

/** A PNG dragged over `zone` then dropped on it (`during`: while it is over); whether the zone showed its hint. */
export async function dropFile(frame, zone, name, buffer, during = async () => {}) {
  const dt = await frame.evaluateHandle(
    ([name, b64]) => {
      const t = new DataTransfer();
      t.items.add(new File([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], name, { type: 'image/png' }));
      return t;
    },
    [name, buffer.toString('base64')],
  );
  await zone.dispatchEvent('dragover', { dataTransfer: dt });
  const hinted = await until(async () => zone.evaluate(e => e.classList.contains('is-drop')));
  await during();
  await zone.dispatchEvent('drop', { dataTransfer: dt });
  return hinted;
}
/** A PNG pasted (Ctrl+V) where the focus is, as the browser does (<body> when nothing has it). */
export const pasteFile = (frame, name, buffer) =>
  frame.evaluate(
    ([name, b64]) => {
      const t = new DataTransfer();
      t.items.add(new File([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], name, { type: 'image/png' }));
      const at = document.activeElement ?? document.body;
      at.dispatchEvent(new ClipboardEvent('paste', { clipboardData: t, bubbles: true, cancelable: true }));
    },
    [name, buffer.toString('base64')],
  );
