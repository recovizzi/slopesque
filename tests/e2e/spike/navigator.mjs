// The spikes' common start (real network, in no suite): the test server, a room, a player whose panel joins it and
// opens the Navigateur; then each address visited by the address field, its result read (the failure card, or the
// site's frame read from inside) and captured. `allSites`: the host permission to every site (the frame bypass);
// `tracking`: webNavigation. An automated browser may be taken for a robot (Google's « sorry » page): said as measured.
import fs from 'node:fs';
import path from 'node:path';
import { admin, player, startServer, until } from '../lib.mjs';

export async function navigator({ allSites = true, tracking = true, out }) {
  fs.mkdirSync(out, { recursive: true });
  await startServer();
  const key = admin('rooms:create', '--name', 'Spike (e2e)').match(/[A-Z0-9]{4}-[A-Z0-9]{4}/)[0];
  const A = await player('light', { tracking, allSites });
  await A.ctx.unroute('https://www.google.com/**'); // the real Google, not the suites' stand-in
  const { page, frame: f } = await A.open({ w: 1000, h: 720 });
  const welcome = f.locator('.room-card.welcome');
  await welcome.waitFor();
  await welcome.getByRole('button', { name: 'Continuer avec ce code' }).click();
  await f.getByRole('button', { name: 'Choisir un salon' }).click();
  await f.getByRole('button', { name: '+ Ajouter' }).click();
  await f.locator('[name="roomKey"]').fill(key);
  await f.locator('.modal').getByRole('button', { name: 'Ajouter' }).click();
  await f.locator('.room-row', { hasText: key }).getByRole('button', { name: 'Rejoindre' }).click();
  await f.locator('.chat-stage .chat').waitFor();
  await f
    .locator('.backdrop')
    .click({ force: true, timeout: 2000 })
    .catch(() => {}); // the settings drawer left open by the first visit
  await f.locator('.app-rail').getByRole('button', { name: 'Applications', exact: true }).click();
  await f.locator('.launcher').getByRole('button', { name: 'Navigateur', exact: true }).click();
  const pane = f.locator('.app-pane[data-app="web"]'),
    field = pane.getByRole('combobox', { name: 'Adresse du site' }),
    card = pane.locator('.browser-failure-card');
  await pane.locator('.browser').waitFor();

  /** The site's frame (a child of the panel's), its state read from inside (10 s at most). */
  async function inside() {
    const child = f.childFrames().find(c => c.url().startsWith('http'));
    if (!child) return { url: null };
    const late = new Promise(r => setTimeout(r, 10000, { url: child.url(), error: 'no answer in 10 s' }));
    const read = child
      .evaluate(() => ({
        url: location.href,
        title: document.title,
        text: document.body?.innerText.replace(/\s+/g, ' ').trim().slice(0, 140) ?? '',
        length: document.body?.innerText.length ?? 0,
      }))
      .catch(e => ({ url: child.url(), error: String(e).slice(0, 80) }));
    return Promise.race([read, late]);
  }

  /** Writes `text` in the address field, Entrée; waits for a card or a site; `name`: its capture. */
  async function visit(text, name, wait = 4000) {
    await field.fill(text);
    await field.press('Enter');
    await until(async () => (await card.count()) > 0 || ((await inside()).length ?? 0) > 200, 20000);
    await page.waitForTimeout(wait); // the site's scripts, a consent wall, a fallback to http
    const failure = (await card.count()) ? await card.locator('h1').first().textContent() : null;
    const r = { text, failure, shown: await field.inputValue(), ...(await inside()), capture: `${name}.png` };
    await page.screenshot({ path: path.join(out, r.capture) });
    console.log(JSON.stringify(r));
    fs.appendFileSync(path.join(out, 'results.jsonl'), JSON.stringify(r) + '\n');
    return r;
  }
  return { A, page, f, pane, field, card, inside, visit };
}
