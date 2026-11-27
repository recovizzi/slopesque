// Jalon 9: Low Tide (its address checked by the host), the chat's scroll button, /effet, the Palmarès and the read-only Partie tab.
import { WEB, check, shot, until } from '../lib.mjs';
import { chooseFile, png, say } from './helpers.mjs';

export async function lowtideEffects({ a, b }) {
  // ---- jalon 9: Low Tide, its address checked by the host
  await say(b.frame, '/activity');
  await b.frame.locator('.act-tile', { hasText: 'Jeux web' }).click();
  await b.frame.locator('.act-format', { hasText: 'Low Tide' }).click();
  await b.frame.locator('.bar .avatar').click();
  await b.frame.locator('.drawer-right .tab', { hasText: 'Partie' }).click();
  await b.frame.locator('[name="webUrl"]').fill(`${WEB.other}/`);
  await b.frame.getByRole('button', { name: 'Vérifier et enregistrer' }).click();
  check(
    await until(
      async () =>
        (
          await b.frame
            .locator('.drawer-right .alert')
            .textContent()
            .catch(() => '')
        ).includes('Autre jeu'),
      10000,
    ),
    'Low Tide: a page declaring another name is refused',
  );
  await b.frame.locator('[name="webUrl"]').fill(`${WEB.ok}/`);
  await b.frame.getByRole('button', { name: 'Vérifier et enregistrer' }).click();
  check(
    await until(async () => (await b.frame.locator('.ok-note').count()) === 1, 10000),
    'Low Tide: the right page is saved for the room',
  );
  await b.frame.locator('.drawer-right [aria-label="Fermer"]').click();
  check(
    await until(
      async () =>
        (await a.frame
          .locator('iframe.web-frame')
          .getAttribute('src')
          .catch(() => '')) === `${WEB.ok}/`,
      10000,
    ),
    'Low Tide: A plays it in the game area',
  );
  await shot(a.page, '16-lowtide');
  await say(b.frame, '/activity');
  await b.frame.locator('.act-tile', { hasText: 'Chat' }).click();
  check(await until(async () => await a.frame.locator('.chat-stage .chat').isVisible()), 'back to the Chat activity');
  await b.frame.locator('.chat-stage .chat').waitFor(); // B's chat moved from the drawer to the stage: its field is a new one
  const list = a.frame.locator('.chat-stage .chat');
  check(
    await until(async () => await list.evaluate(el => el.scrollHeight - el.scrollTop - el.clientHeight < 40)),
    'chat: opened at its bottom',
  );
  if (await list.evaluate(el => el.scrollHeight > el.clientHeight + 100)) {
    await list.evaluate(el => {
      el.scrollTop = 0;
    });
    check(
      await until(async () => (await a.frame.locator('.chat-stage .to-bottom').count()) === 1),
      'chat: scrolled up, the button to go back down',
    );
    await say(b.frame, 'un message pendant que A lit plus haut');
    check(
      await until(
        async () =>
          (await a.frame
            .locator('.chat-stage .to-bottom b')
            .textContent()
            .catch(() => '')) === '1',
      ),
      'chat: the button counts the new messages',
    );
    await shot(a.page, '16b-chat-bottom-button');
    await a.frame.locator('.chat-stage .to-bottom').click();
    check(
      await until(async () => (await a.frame.locator('.chat-stage .to-bottom').count()) === 0),
      'chat: back at the bottom, the button gone',
    );
  } else check(false, 'chat: too short to scroll (the test needs more messages)');

  // /effet: on everyone's screen, nothing kept
  await a.frame.locator('[name="text"]').fill('/effet ');
  check(
    await until(async () => (await a.frame.locator('.emoji-suggest li').count()) === 6),
    '/effet: the six effects suggested',
  );
  await say(a.frame, '/effet firework');
  check(
    await until(
      async () =>
        (await b.frame.locator('.fx-dim.on').count()) === 1 &&
        (await b.frame.locator('.fx-layer canvas').count()) === 2,
    ),
    "/effet firework: B's area goes dark, the rockets in its sky",
  );
  await shot(b.page, '16c-firework');
  await say(a.frame, '/effet tomato Hugo');
  check(
    await until(async () => (await b.frame.locator('.fx-spot.in-middle .fx-stain').count()) === 1, 3000),
    "/effet tomato Hugo: the tomato bursts on Hugo's photo, for B",
  );
  await shot(b.page, '16d-tomato');
  await say(a.frame, '/effet hammer Hugo');
  check(
    await until(async () =>
      (
        await a.frame
          .locator('.chat-note')
          .textContent()
          .catch(() => '')
      ).includes('Un effet est déjà en cours sur une photo'),
    ),
    '/effet: one effect on a photo at a time (said to A)',
  );
  await b.page.waitForTimeout(3000);
  await say(a.frame, '/effet screamer');
  check(
    await until(async () =>
      (
        await a.frame
          .locator('.chat-note')
          .textContent()
          .catch(() => '')
      ).includes("Ajoute d'abord une image"),
    ),
    '/effet screamer without a picture waiting: asks for one',
  );
  const images = await b.frame.locator('.msg img.msg-image').count();
  await chooseFile(a.frame, 'bou.png', await png(a.frame, 600, 400, '#7b2cbf'));
  await a.frame.getByRole('button', { name: /^Image/ }).click();
  await say(a.frame, '/effet screamer');
  check(
    await until(
      async () =>
        (
          (await b.frame
            .locator('.fx-screamer img')
            .getAttribute('src')
            .catch(() => '')) ?? ''
        ).startsWith('data:image/webp'),
      4000,
    ),
    "/effet screamer: A's image a second on B's screen, sent once (not stored)",
  );
  check(
    await until(async () => (await b.frame.locator('.fx-screamer').count()) === 0, 4000),
    '/effet screamer: gone after its second',
  );
  check(
    (await a.frame.locator('.attach-bar').count()) === 0 &&
      (await b.frame.locator('.msg img.msg-image').count()) === images,
    '/effet screamer: the picture used, not sent in the chat',
  );

  // the Palmarès in the Chat activity too; the Partie tab, read only for a player who isn't the host
  if (!(await a.frame.evaluate(() => document.body.classList.contains('left-open'))))
    await a.frame.locator('.bar [aria-label="Joueurs"]').click();
  await a.frame.locator('.drawer-left .tab', { hasText: 'Palmarès' }).click();
  check(
    await until(async () => (await a.frame.locator('.drawer-left .pal, .drawer-left [data-pal]').count()) > 0),
    'Chat activity: the Palmarès can be read',
  );
  await a.frame.locator('.drawer-left .tab', { hasText: 'Joueurs' }).click();
  await a.frame.locator('.bar .avatar').click();
  await a.frame.locator('.drawer-right .tab', { hasText: 'Partie' }).click();
  check(
    (await until(
      async () =>
        (await a.frame
          .locator('.drawer-right .ro-settings .ro-value')
          .first()
          .textContent()
          .catch(() => '')) === 'Chat',
    )) && (await a.frame.locator('.drawer-right select').count()) === 0,
    "Partie: read only for a player who isn't the host (the settings, no control)",
  );
  await a.frame.locator('.drawer-right [aria-label="Fermer"]').click();
}
