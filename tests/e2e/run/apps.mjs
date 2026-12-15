// The applications mode (openspec add-personal-apps): A opens the launcher (over the stage only: Escape, a click on the
// veil close it), opens the Sondage (its chunk, the chat in the left drawer), sends a poll from it (run/apps-poll.mjs),
// goes back to the Salon; with the
// « Bientôt » apps made openable (the development build's device key, design.md decision 6) opens 5 apps — one shown
// again moves to the left —, then a 6th: the confirmation closes the one opened first; a ✕ asks then closes, the one
// shown brings the Salon back; the open apps found again in another panel; at 360 px the open apps alone scroll; B
// mentions A while A is in an app: a red dot on Salon. Light and dark. Run after effects() (the Chat activity, B hosts).
import { check, shot, until } from '../lib.mjs';
import { appPoll } from './apps-poll.mjs';
import { inside, mention, overflows, scheme, tipSaying } from '../page.mjs';

const ids = frame =>
  frame.locator('.app-open .app-bubble:not(.is-leaving)').evaluateAll(els => els.map(e => e.dataset.flip).join(' '));
const rail = frame => frame.locator('.app-rail');
const bubble = (frame, name) => rail(frame).getByRole('button', { name, exact: true });

async function launch(frame, name) {
  await bubble(frame, 'Applications').click();
  await frame.locator('.launcher').waitFor();
  await frame
    .locator('.launcher')
    .getByRole('button', { name: new RegExp(`^${name}`) })
    .click();
  await until(async () => (await frame.locator('.launcher').count()) === 0);
}

export async function apps({ A, a, b }) {
  const f = a.frame;
  const wasOpen = (await f.locator('body.left-open').count()) === 1;
  check(
    (await bubble(f, 'Salon').count()) === 1 &&
      (await bubble(f, 'Applications').count()) === 1 &&
      (await f.locator('.app-open .app-bubble').count()) === 0,
    'apps: the header shows Salon and Applis, no app open',
  );
  check((await bubble(f, 'Salon').getAttribute('aria-current')) === 'true', 'apps: Salon is the bubble shown');
  await shot(a.page, '40a-apps-header-0');

  // the launcher: over the stage only, Escape and a click on the veil close it
  await bubble(f, 'Applications').click();
  const launcher = f.locator('.launcher');
  check(await until(async () => (await launcher.count()) === 1), 'apps: Applis opens the launcher');
  const tiles = launcher.locator('.app-tile');
  check(
    (await tiles.count()) === 10 &&
      (await launcher.getByRole('button', { name: 'Sondage', exact: true }).isEnabled()) &&
      (await launcher.getByRole('button', { name: 'Navigateur', exact: true }).isEnabled()) &&
      (await launcher.getByRole('button', { name: 'Stickers et emoji', exact: true }).isEnabled()) &&
      (await launcher.getByRole('button', { name: 'Mon ESN, bientôt' }).isDisabled()) &&
      (await launcher.getByRole('button', { name: 'Paroles, bientôt' }).isDisabled()) &&
      (await launcher.getByRole('button', { name: 'Paquets de cartes', exact: true }).isEnabled()) &&
      (await launcher.getByRole('button', { name: 'Dessin', exact: true }).isEnabled()) &&
      (await launcher.getByRole('button', { name: 'Propositions', exact: true }).isEnabled()) &&
      (await launcher.getByRole('button', { name: 'Ma Petite Histoire', exact: true }).isEnabled()) &&
      (await launcher.locator('.app-tile:disabled').count()) === 2 &&
      (await launcher.locator('.tag', { hasText: 'Bientôt' }).count()) === 2,
    'apps: 10 apps in the launcher, the Sondage, the Navigateur, Texte riche, Stickers et emoji, Paquets de cartes, Dessin, Propositions and Ma Petite Histoire ready, the 2 others (Mon ESN, Paroles) « Bientôt » and disabled',
  );
  check(
    await launcher.evaluate(l => {
      const stage = l.closest('.stage').getBoundingClientRect(),
        r = l.getBoundingClientRect();
      return Math.abs(r.left - stage.left) < 1 && Math.abs(r.width - stage.width) < 1;
    }),
    'apps: the launcher covers the stage only',
  );
  await shot(a.page, '40b-apps-launcher');
  await scheme(a, 'dark');
  await shot(a.page, '40b-apps-launcher-dark');
  await scheme(a, 'light');
  await f.locator('body').press('Escape');
  check(await until(async () => (await launcher.count()) === 0), 'apps: Escape closes the launcher');
  await bubble(f, 'Applications').click();
  await launcher.waitFor();
  const box = await launcher.boundingBox();
  await a.page.mouse.click(box.x + box.width - 30, box.y + box.height - 30);
  check(await until(async () => (await launcher.count()) === 0), 'apps: a click on the veil closes the launcher');

  // the Sondage: its pane, the chat in the left drawer; back to the Salon
  await launch(f, 'Sondage');
  check(
    await until(async () => (await f.locator('.app-pane[data-app="poll"]:not([hidden])').count()) === 1, 8000),
    'apps: the Sondage opens on the stage (its chunk loaded)',
  );
  // the drawer as in a game: its tabs Chat, Joueurs, Palmarès (the one chosen before kept: Chat chosen here)
  if (wasOpen) await f.locator('.drawer-left .tab', { hasText: 'Chat' }).click();
  check(
    (await until(async () => (await f.locator('.app-pane[data-app="poll"] .poll-composer').count()) === 1, 8000)) &&
      (await bubble(f, 'Sondage').getAttribute('aria-current')) === 'true' &&
      (await f.locator('.chat-stage .chat').count()) === 0 &&
      (await f.locator('.drawer-left .chat').count()) === 1,
    'apps: the Sondage shown, its bubble current, the chat in the left drawer',
  );
  await a.page.waitForTimeout(400); // its bubble risen
  await shot(a.page, '40c-apps-poll');
  await appPoll({ a, b });
  await bubble(f, 'Salon').click();
  check(
    await until(
      async () =>
        (await f.locator('.chat-stage .chat').isVisible()) &&
        (await f.locator('.app-pane[data-app="poll"]').isHidden()),
    ),
    'apps: Salon brings the room back, the Sondage kept (hidden)',
  );

  // five apps, one shown again moves to the left; the 6th asks to close the one opened first
  await f.evaluate(() => localStorage.setItem('slp-apps-try-soon', '1'));
  await launch(f, 'Navigateur');
  await launch(f, 'Texte riche');
  check((await ids(f)) === 'text web poll', 'apps: the newest at the left (Texte riche, Navigateur, Sondage)');
  await bubble(f, 'Sondage').click();
  check(await until(async () => (await ids(f)) === 'poll text web'), 'apps: the Sondage shown again moves to the left');
  await launch(f, 'Mon ESN');
  await launch(f, 'Paquets de cartes');
  check(
    await until(async () => (await ids(f)) === 'decks esn poll text web'),
    'apps: five apps open, the most recent at the left',
  );
  // icons only: no visible label under a bubble, the full name in the tooltip and the accessible name
  check(
    (await rail(f).locator('.app-name').count()) === 0 &&
      (await rail(f)
        .locator('.app-bubble-btn')
        .evaluateAll(bs => bs.every(b => b.textContent.trim() === ''))),
    'apps: no visible label under the bubbles (icons only)',
  );
  await bubble(f, 'Paquets de cartes').hover();
  check(
    !!(await tipSaying(f, t => t === 'Paquets de cartes')),
    'apps: the tooltip of an app bubble says its full name',
  );
  await shot(a.page, '40d-apps-tooltip');
  await a.page.mouse.move(0, 0);
  await a.page.waitForTimeout(400); // the moves done
  await shot(a.page, '40d-apps-header-5');
  await scheme(a, 'dark');
  await shot(a.page, '40d-apps-header-5-dark');
  await scheme(a, 'light');
  await bubble(f, 'Applications').click();
  await launcher.getByRole('button', { name: /^Stickers et emoji/ }).click();
  const dialog = f.locator('.modal.apps-confirm');
  check(
    (await until(async () => (await dialog.count()) === 1)) &&
      (await dialog.getByRole('heading').textContent()) === 'Ouvrir « Stickers et emoji » ?' &&
      (await dialog.textContent()).includes('Fermer « Sondage », la plus ancienne, pour ouvrir « Stickers et emoji »'),
    'apps: a 6th app asks to close the one opened first (the Sondage, though shown since)',
  );
  await shot(a.page, '40e-apps-sixth');
  await dialog.getByRole('button', { name: 'Annuler' }).click();
  check(
    (await until(async () => (await dialog.count()) === 0)) && (await ids(f)) === 'decks esn poll text web',
    'apps: « Annuler » changes nothing',
  );
  await launcher.getByRole('button', { name: /^Stickers et emoji/ }).click();
  await dialog.getByRole('button', { name: 'Fermer et ouvrir' }).click();
  check(
    await until(async () => (await ids(f)) === 'stickers decks esn text web'),
    'apps: « Fermer et ouvrir »: the Sondage closed, Stickers et emoji open at the left',
  );
  check(
    (await f.locator('.launcher').count()) === 0 && (await f.locator('.app-pane[data-app="poll"]').count()) === 0,
    'apps: the launcher closed, the Sondage unmounted',
  );

  // ✕: asks first; the app shown closed brings the Salon back
  await rail(f).getByRole('button', { name: 'Fermer Mon ESN' }).click();
  check(
    (await until(async () => (await dialog.count()) === 1)) &&
      (await dialog.getByRole('heading').textContent()) === 'Fermer « Mon ESN » ?',
    'apps: the ✕ asks « Fermer « Mon ESN » ? »',
  );
  await shot(a.page, '40f-apps-close');
  await scheme(a, 'dark');
  await shot(a.page, '40f-apps-close-dark');
  await scheme(a, 'light');
  await dialog.getByRole('button', { name: 'Fermer', exact: true }).click();
  check(await until(async () => (await ids(f)) === 'stickers decks text web'), 'apps: Mon ESN closed');
  await rail(f).getByRole('button', { name: 'Fermer Stickers et emoji' }).click();
  await dialog.getByRole('button', { name: 'Fermer', exact: true }).click();
  check(
    (await until(async () => (await ids(f)) === 'decks text web')) &&
      (await until(async () => (await bubble(f, 'Salon').getAttribute('aria-current')) === 'true')) &&
      (await f.locator('.chat-stage .chat').isVisible()),
    'apps: the app shown closed: back to the Salon',
  );

  // kept on the device: another panel finds them, Texte riche shown
  await bubble(f, 'Texte riche').click();
  const again = await A.open();
  check(
    (await until(async () => (await ids(again.frame)) === 'text decks web', 15000)) &&
      (await until(async () => (await again.frame.locator('.app-pane[data-app="text"]:not([hidden])').count()) === 1)),
    'apps: the open apps and the one shown found again in another panel',
  );
  await again.page.close();

  // 360 px: the open apps alone scroll, nothing wider than the panel
  const small = await A.open({ w: 360, h: 620 });
  const s = small.frame,
    row = s.locator('.app-open');
  await until(async () => (await ids(s)) === 'text decks web', 15000);
  await rail(s).getByRole('button', { name: 'Fermer Navigateur' }).waitFor();
  const salonX = async () => (await bubble(s, 'Salon').boundingBox()).x;
  const x0 = await salonX();
  check(
    (await row.evaluate(r => r.scrollWidth > r.clientWidth)) &&
      (await inside(bubble(s, 'Salon'))) &&
      (await inside(bubble(s, 'Applications'))) &&
      (await inside(s.locator('.bar .avatar'))) &&
      (await inside(s.locator('.bar .key-badge'))) &&
      (await overflows(s, '.bar')).length === 0,
    'apps, 360 px: the open apps overflow their row only; Salon, Applis, the key and the avatar inside the panel',
  );
  await shot(small.page, '40g-apps-360');
  const r = await row.boundingBox();
  await small.page.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
  await small.page.mouse.wheel(0, 200);
  check(
    (await until(async () => (await row.evaluate(e => e.scrollLeft)) > 0)) && (await salonX()) === x0,
    'apps, 360 px: the wheel scrolls the open apps sideways, Salon stays put',
  );
  await scheme(small, 'dark');
  await shot(small.page, '40g-apps-360-dark');
  await small.page.close();
  await a.page.bringToFront();

  // the room needs me while I'm in an app: B mentions A, the drawer closed
  if (wasOpen) await f.locator('.drawer-left [aria-label="Fermer le panneau"]').click();
  await until(async () => (await f.locator('body.left-open').count()) === 0);
  check(await mention(b.frame, 'Léa', ' tu passes au salon ?'), 'apps: B mentions A while A is in Texte riche');
  check(
    await until(async () => (await bubble(f, 'Salon, on te mentionne').count()) === 1, 8000),
    'apps: a red dot on Salon, « Salon, on te mentionne »',
  );
  check((await f.locator('.app-bubble.room .app-dot').count()) === 1, 'apps: the dot drawn on the Salon bubble');
  await bubble(f, 'Salon, on te mentionne').hover();
  check(
    !!(await tipSaying(f, t => t === 'Salon · Chat : on te mentionne')),
    'apps: its tooltip: « Salon · Chat : on te mentionne »',
  );
  await shot(a.page, '40h-apps-salon-dot');
  await bubble(f, 'Salon, on te mentionne').click();
  check(
    await until(async () => (await f.locator('.app-bubble.room .app-dot').count()) === 0),
    'apps: back to the Salon, the dot goes',
  );

  // left as found: no app open, the « Bientôt » apps closed again, the drawer as it was
  for (const name of ['Texte riche', 'Paquets de cartes', 'Navigateur']) {
    await rail(f)
      .getByRole('button', { name: `Fermer ${name}` })
      .click();
    await dialog.getByRole('button', { name: 'Fermer', exact: true }).click();
    await until(async () => (await dialog.count()) === 0);
  }
  await f.evaluate(() => localStorage.removeItem('slp-apps-try-soon'));
  check(await until(async () => (await ids(f)) === ''), 'apps: every app closed');
  if (wasOpen)
    await f
      .locator('.bar')
      .getByRole('button', { name: /^Joueurs/ })
      .click();
}
