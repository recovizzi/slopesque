// The Texte riche's editor on the glass (add-book-app round r2, R2-02 and R2-03): in the Texte riche app and in
// Propositions, its bar wears the glass in the device's tone — the theme button at the bar's end, the same piece and
// the same preference as Dessin's (switched in one app, the other follows) — and every text and icon of the bar, of
// its menus and of the emoji picker is measured (../contrast.mjs: 4.5:1 for a text, 3:1 for an icon), in both tones
// and both themes of the app. The shots `R2-02-<app>-<surface>-<tone>-app-<theme>-780` and `R2-03-*`.
import { check, shot, until } from '../lib.mjs';
import { launch } from '../apps.mjs';
import { lowContrast, sayLow, settled } from '../contrast.mjs';
import { scheme } from '../page.mjs';
import { openApp, pane as proposals } from './setup.mjs';

const richtext = frame => frame.locator('.app-pane[data-app="text"]');
const themeButton = app => app.getByRole('button', { name: /^Interface (sombre|givrée) — passer/ });
const toneOf = app => app.locator('.rt-app').getAttribute('data-glass');

async function setTone(app, tone) {
  if ((await toneOf(app)) !== tone) await themeButton(app).click();
  return until(async () => (await toneOf(app)) === tone);
}

async function measured(g, selector, what, name) {
  const low = await lowContrast(g.frame, selector);
  check(low.length === 0, `glass contrast: ${what} (${low.length ? sayLow(low) : 'every text and icon'})`);
  await shot(g.page, name);
}

/** A menu of the bar opened by its button, measured, closed by Échap. */
async function menu(g, button, what, name) {
  await button.click();
  await g.frame.locator('.menu').first().waitFor({ timeout: 5000 });
  await measured(g, '.menu', what, name);
  await g.page.keyboard.press('Escape');
  await until(async () => (await g.frame.locator('.menu').count()) === 0, 3000);
}

/** The bar, its menus and the emoji picker of the editor in `app`, in each tone of each theme. */
async function surfaces(g, app, name) {
  const bar = app.getByRole('toolbar', { name: 'Mise en forme' });
  for (const colors of ['light', 'dark']) {
    await scheme(g, colors);
    for (const tone of ['dark', 'frost']) {
      check(await setTone(app, tone), `glass contrast: ${name}, the interface ${tone}`);
      await settled(g.frame);
      await g.page.mouse.move(5, 5);
      const at = `${tone}-app-${colors}-780`;
      const say = `${name}, ${tone === 'dark' ? 'sombre' : 'givrée'}, app ${colors === 'dark' ? 'sombre' : 'claire'}`;
      await measured(g, `.app-pane .rt-tools`, `the bar (${say})`, `R2-02-${name}-bar-${at}`);
      await menu(
        g,
        bar.getByRole('button', { name: 'Style du paragraphe' }),
        `the styles (${say})`,
        `R2-02-${name}-styles-${at}`,
      );
      await menu(g, bar.getByRole('button', { name: 'Listes' }), `the lists (${say})`, `R2-02-${name}-lists-${at}`);
      await bar.getByRole('button', { name: /^Insérer/ }).click();
      await g.frame.locator('.menu').first().waitFor({ timeout: 5000 });
      await measured(g, '.menu', `« Insérer » (${say})`, `R2-02-${name}-insert-${at}`);
      await g.frame.getByRole('menuitem', { name: 'Emoji' }).click();
      const emoji = g.frame.locator('.emoji-pop:not([hidden])');
      await emoji.locator('button.emoji').first().waitFor({ timeout: 10000 });
      await measured(g, '.emoji-pop', `the emoji picker (${say})`, `R2-02-${name}-emoji-${at}`);
      await g.page.keyboard.press('Escape');
    }
  }
  await scheme(g, 'light');
}

export async function glassContrast({ g }) {
  // Texte riche: the bar on the glass, its theme button at its end
  await launch(g.frame, 'Texte riche');
  const text = richtext(g.frame);
  await text.locator('.rt-app').waitFor({ timeout: 15000 });
  const bar = text.getByRole('toolbar', { name: 'Mise en forme' });
  const button = themeButton(text);
  check(
    (await bar.evaluate(el => el.classList.contains('glass'))) &&
      (await button.count()) === 1 &&
      (await bar.evaluate((el, b) => el.contains(b), await button.elementHandle())),
    'Texte riche: its bar on the glass, the theme button at its end (R2-03)',
  );
  await setTone(text, 'dark');
  await shot(g.page, 'R2-03-richtext-dark-780');
  await button.click();
  check(
    await until(async () => (await toneOf(text)) === 'frost'),
    'Texte riche: the theme button — the frost interface',
  );
  await shot(g.page, 'R2-03-richtext-frost-780');
  // the same preference: Propositions opens frosted
  await openApp(g.frame);
  const app = proposals(g.frame);
  await app.getByRole('button', { name: 'Nouvelle proposition' }).first().click();
  await app.locator('.rt-app').waitFor();
  check(
    await until(async () => (await toneOf(app)) === 'frost'),
    'Propositions: its writing in the tone chosen in Texte riche — one preference of the device (R2-03)',
  );
  await shot(g.page, 'R2-03-proposals-frost-780');
  await surfaces(g, app, 'proposals');
  await launch(g.frame, 'Texte riche');
  await surfaces(g, text, 'richtext');
  await setTone(text, 'dark');
}
