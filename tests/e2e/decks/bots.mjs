// The robots' names (openspec: add-decks-app, « Un jeu de noms de robots », card-games « Les noms des robots »): Léa
// opens « Noms de robots » (the Classique group of three pills), creates a set (ten robot pills pre-filled with
// Slopesque's names, each one written on its pill), a twin refused under its pill (saving greyed), the last row
// dragged to the top by its grip, then the set on the felt (its first three names). Hugo, the host, picks it in
// « Partie » (its names scrolling on hover); the robots of the next deal wear its names. Light and dark, 360 px.
import { check, shot, until } from '../lib.mjs';
import { scheme } from '../page.mjs';
import { toRoom } from '../apps.mjs';
import { both, narrow, openApp, pane } from './setup.mjs';

export const PIRATES = [
  'Barbe-Noire',
  'Barbe-Rousse', // 12 characters: the longest a name may be
  'Long John',
  'Anne Bonny',
  'William Kidd',
  'Francis',
  'Mary Read',
  'Edward Teach',
  'Jack Rackham',
  'Henry Morgan',
];
export const CLASSIC = [
  'Boulon',
  'Biscotte',
  'Pixel',
  'Nougat',
  'Gaston',
  'Clafoutis',
  'Pépin',
  'Tic-Tac',
  'Zinzin',
  'Grelot',
];
const SAVED = [PIRATES[9], ...PIRATES.slice(0, 9)]; // Henry Morgan moved to the top

const fields = app => app.getByRole('textbox', { name: /^Nom du robot/ });
const values = app => fields(app).evaluateAll(f => f.map(x => x.value));
/** The names of the robots seated at the table (their pills). */
export const robotsAt = frame => frame.locator('.cg-seats .cg-seat.is-robot .seat-name').allTextContents();

/** The robots' tab of the app, opened. */
async function robotsTab(frame) {
  await openApp(frame);
  await pane(frame)
    .getByRole('tab', { name: /^(Noms de robots|Robots)/ })
    .click();
}

export async function botNames({ G, g }) {
  const f = g.frame,
    app = pane(f);
  await robotsTab(f);
  check(
    (await until(
      async () =>
        (await app.getByRole('button', { name: 'Classique, les robots de Slopesque (par défaut)' }).count()) === 1,
    )) && (await app.locator('.dk-bots').first().locator('.cg-seat .seat-bot').count()) === 3,
    'decks: « Noms de robots » — the Classique group, three robot pills with the robot icon',
  );

  // ---- a new set: Slopesque's names on ten pills, each written on its pill
  await app.getByRole('button', { name: 'Nouveau jeu', exact: true }).click();
  check(
    (await until(async () => (await fields(app).count()) === 10)) &&
      JSON.stringify(await values(app)) === JSON.stringify(CLASSIC) &&
      (await app.locator('.dk-bots-list .seat-bot').count()) === 10,
    'decks: « Nouveau jeu » — ten robot pills with Slopesque’s names',
  );
  for (const [i, n] of PIRATES.entries()) await fields(app).nth(i).fill(n);
  await fields(app).nth(4).fill('jack rackham'); // a twin of the 9th, case aside: the later one is wrong
  const create = app.getByRole('button', { name: 'Créer le jeu' });
  check(
    (await until(async () => (await app.getByText('Déjà pris plus haut').count()) === 1)) &&
      (await fields(app).nth(8).getAttribute('aria-invalid')) === 'true' &&
      (await create.isDisabled()),
    'decks: a twin (« jack rackham », « Jack Rackham ») — said under its pill, « Créer le jeu » greyed',
  );
  await fields(app).nth(8).scrollIntoViewIfNeeded();
  await both(g, '64a-decks-bots-editor');
  await fields(app).nth(4).fill('William Kidd');
  check(await until(async () => await create.isEnabled()), 'decks: the twin fixed — « Créer le jeu » back');

  // ---- the last row moved up: dragged by its grip over two rows, then ↑ on its grip to the top
  const grips = app.getByRole('button', { name: 'Déplacer le nom' }),
    mouse = g.page.mouse;
  await grips.nth(9).scrollIntoViewIfNeeded();
  const from = await grips.nth(9).boundingBox(),
    to = await grips.nth(7).boundingBox();
  await mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await mouse.down();
  await mouse.move(from.x + from.width / 2, to.y + to.height / 2 - 6, { steps: 12 });
  await mouse.up();
  check(
    await until(async () => (await values(app))[7] === 'Henry Morgan'),
    'decks: « Henry Morgan » dragged by its grip two rows up',
  );
  await grips.nth(7).focus();
  for (let k = 0; k < 7; k++) await g.page.keyboard.press('ArrowUp');
  check(
    await until(async () => JSON.stringify(await values(app)) === JSON.stringify(SAVED)),
    'decks: then ↑ on its grip — « Henry Morgan » first',
  );
  await create.click();
  const group = app.getByRole('button', { name: 'Robots de Léa : Henry Morgan, Barbe-Noire, Barbe-Rousse…' });
  check(
    (await until(async () => (await group.count()) === 1)) &&
      JSON.stringify(await group.locator('.seat-name').allTextContents()) ===
        JSON.stringify(['Barbe-Rousse', 'Barbe-Noire', 'Henry Morgan']),
    'decks: the set on the felt — its first three names as three robot pills, the first in front',
  );
  await both(g, '64b-decks-bots-felt');
  await narrow(G, [
    ['64b-decks-bots-felt', fr => robotsTab(fr)],
    [
      '64a-decks-bots-editor',
      async fr => {
        await pane(fr)
          .getByRole('button', { name: /^Robots de Léa/ })
          .click();
        await fields(pane(fr)).nth(2).fill('henry morgan');
        await pane(fr).getByText('Déjà pris plus haut').waitFor();
      },
    ],
  ]);
  await toRoom(f);
}

/** Hugo, the host, in « Partie »: the robots' names list (Léa's set's names scroll under the pointer), Léa's picked. */
export async function pickBots({ H, h }) {
  const hf = h.frame,
    drawer = hf.locator('.drawer-right');
  await drawer.getByRole('button', { name: /^Noms des robots : Classique/ }).click();
  const list = hf.getByRole('listbox', { name: 'Noms des robots' });
  const option = list.getByRole('option', { name: /^Robots de Léa, de Léa : Henry Morgan, Barbe-Noire/ });
  check(
    (await until(async () => (await list.getByRole('option').count()) === 2)) && (await option.count()) === 1,
    "decks: the host's robots' names — Classique, then Léa's set",
  );
  const hovered = async name => {
    await option.hover();
    await h.page.waitForTimeout(1200); // its names scroll while hovered
    await shot(h.page, name);
  };
  await hovered('64c-decks-partie-bots');
  const moved = await option.locator('.marquee-track').evaluate(e => getComputedStyle(e).transform);
  check(moved !== 'none' && moved !== 'matrix(1, 0, 0, 1, 0, 0)', "decks: the hovered option's names scroll");
  await scheme(h, 'dark');
  await hovered('64c-decks-partie-bots-dark');
  await scheme(h, 'light');
  const before = await robotsAt(hf);
  await option.click();
  check(
    await until(
      async () =>
        (await drawer.getByRole('button', { name: /^Noms des robots : Robots de Léa, de Léa/ }).count()) === 1,
    ),
    "decks: the host chose Léa's robots' names",
  );
  check(
    before.length === 4 &&
      before.every(n => CLASSIC.includes(n)) &&
      (await until(async () => {
        const now = await robotsAt(hf);
        return now.length === 4 && now.every(n => PIRATES.includes(n)) && new Set(now).size === 4;
      })),
    `decks: before the deal, the seated robots wear Léa's names at once (${(await robotsAt(hf)).join(', ')})`,
  );
  await narrow(H, [
    [
      '64c-decks-partie-bots',
      async fr => {
        await fr.locator('.bar .avatar').click();
        await fr.locator('.drawer-right .tab', { hasText: 'Partie' }).click();
        await fr
          .locator('.drawer-right')
          .getByRole('button', { name: /^Noms des robots :/ })
          .click();
        await fr
          .getByRole('listbox', { name: 'Noms des robots' })
          .getByRole('option', { name: /^Robots de Léa/ })
          .hover();
        await fr.waitForTimeout(800);
      },
    ],
  ]);
}

/** During the deal, the host picks Classique then Léa's names again: the robots keep theirs (until the next deal). */
export async function frozenNames({ h }) {
  const hf = h.frame,
    drawer = hf.locator('.drawer-right'),
    dealt = await robotsAt(hf);
  await hf.locator('.bar .avatar').click();
  await drawer.locator('.tab', { hasText: 'Partie' }).click();
  for (const [name, now] of [
    [/^Classique/, /^Noms des robots : Classique/],
    [/^Robots de Léa, de Léa/, /^Noms des robots : Robots de Léa, de Léa/],
  ]) {
    await drawer.getByRole('button', { name: /^Noms des robots :/ }).click();
    await hf.getByRole('listbox', { name: 'Noms des robots' }).getByRole('option', { name }).click();
    await until(async () => (await drawer.getByRole('button', { name: now }).count()) === 1);
    await hf.waitForTimeout(500);
    check(
      JSON.stringify(await robotsAt(hf)) === JSON.stringify(dealt),
      `decks: during the deal, the host picks ${String(name)} — the robots keep their names (${dealt.join(', ')})`,
    );
  }
  await drawer.locator('[aria-label="Fermer"]').click();
}

/** The deal's robots: each one named from Léa's set, none twice. */
export async function robotNames({ H, h }) {
  const names = await robotsAt(h.frame);
  check(
    names.length > 0 && names.every(n => PIRATES.includes(n)) && new Set(names).size === names.length,
    `decks: the robots at the table wear Léa's names, none twice (${names.join(', ')})`,
  );
  await both(h, '64d-decks-robots-table');
  await narrow(H, [['64d-decks-robots-table', async () => {}]]);
}
