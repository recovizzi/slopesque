// The chat folds when Dessin opens in a panel narrower than 900 px (registry `foldChatBelow`); a wider panel keeps it.
import { check, shot, until } from '../lib.mjs';
import { openApp, pane } from './setup.mjs';

/** Dessin closed from the rail (asked first): the open apps are kept on the device, a new panel would find it. */
async function closeApp(frame) {
  await frame.locator('.app-rail').getByRole('button', { name: 'Fermer Dessin' }).click();
  await frame.locator('.modal.apps-confirm').getByRole('button', { name: 'Fermer', exact: true }).click();
  await until(async () => (await frame.locator('.app-open .app-bubble[data-flip="draw"]').count()) === 0);
}

export async function narrowPanel({ L, p: first }) {
  await closeApp(first.frame);
  await first.page.close();
  const open = async (w, h) => {
    const p = await L.open({ w, h });
    await p.frame.locator('.chat-stage .chat').waitFor({ timeout: 15000 });
    const before = (await p.frame.locator('body.left-open').count()) === 1;
    await openApp(p.frame);
    return { p, before };
  };
  const small = await open(700, 620);
  check(
    small.before &&
      (await until(async () => (await small.p.frame.locator('body.left-open').count()) === 0)) &&
      (await pane(small.p.frame).locator('.dw-home').count()) === 1,
    'draw: Dessin opened in a 700 px panel — the chat folds',
  );
  await shot(small.p.page, '72a-draw-folded-700');
  await closeApp(small.p.frame);
  await small.p.page.close();

  const wide = await open(1000, 620);
  await wide.p.page.waitForTimeout(600);
  check(
    wide.before && (await wide.p.frame.locator('body.left-open').count()) === 1,
    'draw: Dessin opened in a 1000 px panel — the chat stays',
  );
  await closeApp(wide.p.frame);
  await wide.p.page.close();
}
