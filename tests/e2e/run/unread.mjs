// The chat's unread count (openspec add-unread-badge): during a game, A closes the chat's drawer; B's messages are
// counted on its button, not a system line nor A's own message (written from A's second panel); reopening clears it;
// « Désactivées » hides it. The drawer open on Joueurs: the count is on its Chat tab, not on the button; choosing Chat
// clears it. A mention of A turns the badge blue, on the button as on the Chat tab, at the usual width and at 360 px,
// light and dark; « Uniquement les mentions » and « Hors jeux » (in a game) count only the mentions; a reply to A's
// message is a mention too (unread-reply.mjs). The Chat activity: no badge anywhere. Run after gamesExtras() (B hosts,
// a game on, A's drawer open).
import { check, shot, until } from '../lib.mjs';
import { mention, say, scheme } from './helpers.mjs';
import { replyBadge } from './unread-reply.mjs';
import { fieldValue } from '../field.mjs';

export async function unread({ A, a, b }) {
  const counter = a.frame.locator('.bar .icon-btn .counter');
  const shows = async (text, ms = 8000) =>
    until(async () => (text ? (await counter.textContent()) === text : (await counter.count()) === 0), ms);
  const closeDrawer = async () => {
    await a.frame.locator('.drawer-left [aria-label="Fermer le panneau"]').click();
    await until(async () => !(await a.frame.locator('body.left-open').count()));
  };
  const openDrawer = () =>
    a.frame
      .locator('.bar')
      .getByRole('button', { name: /^Joueurs/ })
      .click();

  await closeDrawer();
  check(await shows(''), 'unread: the drawer just closed, no badge');
  await say(b.frame, 'Tu suis toujours le chat ?');
  await say(b.frame, 'Deux messages pendant ton jeu');
  check(await shows('2'), 'unread: B writes 2 messages, the drawer button shows « 2 »');
  check(
    (await a.frame.locator('.bar').getByRole('button', { name: 'Joueurs, 2 nouveaux messages' }).count()) === 1,
    'unread: the button is read « Joueurs, 2 nouveaux messages »',
  );
  await shot(a.page, '10d-unread-badge');

  // a system line (« … passe à la Roulette. ») then B's third message: 3, not 4
  await say(b.frame, '/activity roulette');
  await until(async () => (await a.frame.locator('.wheel-legend').count()) > 0, 8000);
  await say(b.frame, 'Et un troisième');
  check(await shows('3'), 'unread: a system line is not counted (3 after it and a third message)');

  // A's own message, from a second panel of the same account (the first, hidden, stays connected for 30 s)
  const second = await A.open();
  await second.frame.locator('[data-name="text"]').waitFor({ timeout: 15000 });
  await say(second.frame, 'Moi, depuis un autre onglet');
  check(
    await until(async () => (await second.frame.locator('.msg', { hasText: 'depuis un autre onglet' }).count()) === 1),
    'unread: A writes from a second panel',
  );
  await second.page.close();
  await a.page.bringToFront();
  await say(b.frame, 'Le quatrième');
  check(await shows('4'), "unread: A's own message is not counted (4 with B's fourth)");

  await openDrawer();
  check(await shows(''), 'unread: reopening the drawer clears the badge');
  await closeDrawer();
  await say(b.frame, 'Encore un');
  check(await shows('1'), 'unread: closed again, only what came since (« 1 »)');

  // « Désactivées » (the Extension tab, kept on the device): no badge
  const notify = v => a.frame.locator('.drawer-right').getByLabel('Notifications').selectOption(v);
  await a.frame.locator('.bar .avatar').click();
  await a.frame.locator('.drawer-right .tab', { hasText: 'Extension' }).click();
  await notify('off');
  await shot(a.page, '10e-unread-setting');
  check(await shows(''), '« Notifications : Désactivées »: the badge goes');
  await a.frame.locator('.drawer-right [aria-label="Fermer"]').click();
  await say(b.frame, 'Tu ne le vois pas');
  await until(async () => (await b.frame.locator('.msg', { hasText: 'Tu ne le vois pas' }).count()) === 1);
  // B's message reached A too (counted once « Complètes » is back, below), and no badge shows meanwhile
  check((await counter.count()) === 0, '« Désactivées »: no badge for a new message');
  await a.frame.locator('.bar .avatar').click();
  await a.frame.locator('.drawer-right .tab', { hasText: 'Extension' }).click();
  await notify('all');
  await a.frame.locator('.drawer-right [aria-label="Fermer"]').click();
  check(await shows('2'), '« Complètes » again: the 2 messages since the drawer closed');
  await mentionBadges({ A, a, b, shows, openDrawer, closeDrawer });
  await replyBadge({ a, b, sent, pillIs, openDrawer, closeDrawer }); // a reply to A's message: blue too
  await openDrawer();
  check(await shows(''), 'unread: the drawer open, no badge');
  await a.frame.locator('.drawer-left .tab', { hasText: 'Chat' }).click();
  await unreadTab({ A, a, b, counter });
  await chatActivity({ a, b, counter, closeDrawer, openDrawer });
}

/** The badge's text and tone in `frame`: on the header's button (`tab` false) or the Chat tab. */
const pill = async (frame, tab) => {
  const c = frame.locator(tab ? '.drawer-left .tab .counter' : '.bar .icon-btn .counter');
  if (!(await c.count())) return '';
  return `${await c.textContent()} ${(await c.getAttribute('class')).includes('accent') ? 'blue' : 'red'}`;
};
const pillIs = (frame, tab, want, ms = 10000) => until(async () => (await pill(frame, tab)) === want, ms);

/** The setting chosen in A's Extension tab. */
async function setNotify(a, v) {
  await a.frame.locator('.bar .avatar').click();
  await a.frame.locator('.drawer-right .tab', { hasText: 'Extension' }).click();
  await a.frame.locator('.drawer-right').getByLabel('Notifications').selectOption(v);
  await a.frame.locator('.drawer-right [aria-label="Fermer"]').click();
}

/** The mentions in blue (EXT-001 2.2), in a game, A's drawer closed with nothing unread: B writes → the button red
 *  « 1 »; B mentions A → blue « 2 ». The drawer open on Joueurs, the same on the Chat tab. At the usual width, then in a
 *  second panel of 360 px, light and dark. Then the settings: « Uniquement les mentions » and « Hors jeux » (in a
 *  game) count the mentions only, blue. */
async function mentionBadges({ A, a, b, shows, openDrawer, closeDrawer }) {
  const tabOf = (frame, name) => frame.locator('.drawer-left .tab', { hasText: name });
  const toggle = frame => frame.locator('.bar').getByRole('button', { name: /^Joueurs/ });
  const shots = async (p, name) => {
    for (const s of ['light', 'dark']) {
      check(await scheme(p, s), `mention badges: the panel in the ${s} theme`);
      await shot(p.page, `${name}-${s}`);
    }
    await scheme(p, 'light');
  };
  const read = async (p, tab, name, w) =>
    check(
      (await p.frame.getByRole(tab ? 'tab' : 'button', { name }).count()) === 1,
      `mention badges (${w}): read « ${name} »`,
    );
  /** One pass in the panel `p`, its drawer closed with nothing unread; `w` the width's name. */
  const pass = async (p, w) => {
    await sent(b, `Un message ordinaire (${w})`);
    check(await pillIs(p.frame, false, '1 red'), `mention badges (${w}): B writes, the button red « 1 »`);
    await shots(p, `10h-unread-button-red-${w}`);
    check(await mention(b.frame, 'Léa', `à toi de jouer (${w})`), `mention badges (${w}): B mentions A`);
    check(await pillIs(p.frame, false, '2 blue'), `mention badges (${w}): the button blue « 2 »`);
    await read(p, false, 'Joueurs, 2 nouveaux messages, dont une mention', w);
    await shots(p, `10k-unread-button-blue-${w}`);
    // the drawer open: the Chat tab read (cleared), then Joueurs
    await toggle(p.frame).click();
    await tabOf(p.frame, 'Chat').click();
    check(await pillIs(p.frame, true, ''), `mention badges (${w}): the Chat tab chosen, cleared`);
    await tabOf(p.frame, 'Joueurs').click();
    await sent(b, `Un autre message ordinaire (${w})`);
    check(await pillIs(p.frame, true, '1 red'), `mention badges (${w}): the drawer on Joueurs, the Chat tab red « 1 »`);
    await shots(p, `10i-unread-tab-red-${w}`);
    check(await mention(b.frame, 'Léa', `encore à toi (${w})`), `mention badges (${w}): B mentions A again`);
    check(await pillIs(p.frame, true, '2 blue'), `mention badges (${w}): the Chat tab blue « 2 »`);
    await read(p, true, 'Chat, 2 nouveaux messages, dont une mention', w);
    await shots(p, `10j-unread-tab-blue-${w}`);
    await p.frame.locator('.drawer-left [aria-label="Fermer le panneau"]').click();
    check(await pillIs(p.frame, false, '2 blue'), `mention badges (${w}): closed, the button blue « 2 »`);
  };

  await openDrawer();
  check(await shows(''), 'mention badges: the drawer reopened, nothing unread');
  await closeDrawer();
  await pass(a, 'usual');
  const narrow = await A.open({ w: 360, h: 620 });
  check(await until(async () => (await narrow.frame.evaluate(() => innerWidth)) === 360, 15000), 'a 360 px panel');
  await until(async () => (await narrow.frame.locator('body.activity-wheel').count()) === 1, 15000);
  if (await narrow.frame.locator('body.left-open').count()) await toggle(narrow.frame).click();
  check(await pillIs(narrow.frame, false, ''), 'mention badges (360): the drawer closed, nothing unread');
  await pass(narrow, '360');
  await narrow.page.close();
  await a.page.bringToFront();
  // the first panel: its 2 since the drawer closed, and the 4 of the second pass (2 mentions)
  check(await pillIs(a.frame, false, '6 blue', 15000), 'mention badges: the first panel counts 6, blue');

  // the settings, in a game: the mentions only (3 of the 6), blue; a plain message adds nothing
  await setNotify(a, 'mentions');
  check(await pillIs(a.frame, false, '3 blue'), '« Uniquement les mentions »: blue « 3 », the mentions only');
  check(
    (await toggle(a.frame).getAttribute('aria-label')) === 'Joueurs, 3 nouvelles mentions',
    '« Uniquement les mentions »: read « Joueurs, 3 nouvelles mentions »',
  );
  await setNotify(a, 'outside-games');
  check(await pillIs(a.frame, false, '3 blue'), '« Hors jeux », in a game: blue « 3 », the mentions only');
  await sent(b, 'Encore un message ordinaire');
  check(await pillIs(a.frame, false, '3 blue'), '« Hors jeux », in a game: a plain message is not counted');
  check(await mention(b.frame, 'Léa', 'et une dernière mention'), 'mention badges: B mentions A once more');
  check(await pillIs(a.frame, false, '4 blue'), '« Hors jeux », in a game: a mention is, blue « 4 »');
  await setNotify(a, 'all');
  check(await pillIs(a.frame, false, '8 blue'), '« Complètes » again: all 8, blue');
}

/** B writes `text`, written again while the server refuses it for its rate (« Doucement : trop de messages. »): this
 *  step sends many messages in a short time. True once B sees it. */
const sent = async (b, text) => {
  const field = b.frame.locator('[data-name="text"]');
  await say(b.frame, text);
  let tried = Date.now();
  return until(async () => {
    if ((await b.frame.locator('.msg', { hasText: text }).count()) > 0) return true;
    if (Date.now() - tried > 1500 && (await fieldValue(field)) === text) {
      tried = Date.now();
      await field.press('Enter');
    }
    return false;
  }, 20000);
};

/** The drawer open on another tab (Joueurs): the Chat tab counts, the header's button doesn't, light and dark; at
 *  360 px in a second panel of A's (a panel keeps its narrowed width when the page grows back); choosing Chat clears
 *  it. */
async function unreadTab({ A, a, b, counter }) {
  const tabCounter = frame => frame.locator('.drawer-left .tab .counter'),
    bar = frame => frame.locator('.bar .icon-btn .counter');
  const tabShows = async (frame, text, ms = 8000) =>
    until(
      async () => (text ? (await tabCounter(frame).textContent()) === text : (await tabCounter(frame).count()) === 0),
      ms,
    );
  const players = async frame => {
    await frame.locator('.drawer-left .tab', { hasText: 'Joueurs' }).click();
    await until(async () => (await frame.getByRole('tab', { name: 'Joueurs', selected: true }).count()) === 1);
  };
  const scheme = async (p, colorScheme) => {
    await p.page.emulateMedia({ colorScheme });
    const dark = colorScheme === 'dark';
    check(
      await until(
        async () => (await p.frame.evaluate(() => matchMedia('(prefers-color-scheme: dark)').matches)) === dark,
      ),
      `unread tab: the panel in the ${colorScheme} theme`,
    );
  };

  await players(a.frame);
  await sent(b, 'Tu regardes les joueurs ?');
  await sent(b, 'Deux messages, le tiroir sur Joueurs');
  check(await tabShows(a.frame, '2'), 'unread tab: the drawer open on Joueurs, B writes 2: the Chat tab shows « 2 »');
  check((await counter.count()) === 0, "unread tab: the header's button shows nothing (the tab only)");
  check(
    (await a.frame.locator('.drawer-left').getByRole('tab', { name: 'Chat, 2 nouveaux messages' }).count()) === 1,
    'unread tab: the Chat tab is read « Chat, 2 nouveaux messages »',
  );
  await shot(a.page, '10f-unread-tab');
  await scheme(a, 'dark');
  await shot(a.page, '10f-unread-tab-dark');
  await scheme(a, 'light');

  // the narrowest panel (360 px): its drawer, opened over the stage on Joueurs, counts on its Chat tab
  const narrow = await A.open({ w: 360, h: 620 });
  check(
    await until(async () => (await narrow.frame.evaluate(() => innerWidth)) === 360, 15000),
    'unread tab: a second panel, 360 px',
  );
  await until(async () => (await narrow.frame.locator('body.activity-wheel').count()) === 1, 15000);
  if (!(await narrow.frame.locator('body.left-open').count()))
    await narrow.frame
      .locator('.bar')
      .getByRole('button', { name: /^Joueurs/ })
      .click();
  await players(narrow.frame);
  await sent(b, 'Et sur un panneau étroit');
  await sent(b, 'Deux de plus');
  check(await tabShows(narrow.frame, '2'), 'unread tab: 360 px, the drawer on Joueurs: the Chat tab shows « 2 »');
  check((await bar(narrow.frame).count()) === 0, "unread tab: 360 px, the header's button shows nothing");
  await shot(narrow.page, '10g-unread-tab-360');
  await scheme(narrow, 'dark');
  await shot(narrow.page, '10g-unread-tab-360-dark');
  await narrow.page.close();
  await a.page.bringToFront();

  check(await tabShows(a.frame, '4', 15000), 'unread tab: the first panel counts the 4 on its Chat tab');
  await a.frame.locator('.drawer-left .tab', { hasText: 'Chat' }).click();
  check(await tabShows(a.frame, ''), 'unread tab: choosing the Chat tab clears it');
  check((await counter.count()) === 0, "unread tab: and the header's button still shows nothing");
}

/** The Chat activity: the chat is the stage, no badge anywhere, the drawer closed or open (on Joueurs). */
async function chatActivity({ a, b, counter, closeDrawer, openDrawer }) {
  const tabCounter = a.frame.locator('.drawer-left .tab .counter');
  await say(b.frame, '/activity chat');
  check(
    await until(async () => (await a.frame.locator('body.activity-chat').count()) === 1, 8000),
    'unread: the host goes back to the Chat activity',
  );
  // B's field moves from the drawer to the stage: written once it is there alone
  await until(
    async () =>
      (await b.frame.locator('body.activity-chat').count()) === 1 &&
      (await b.frame.locator('[data-name="text"]').count()) === 1,
    8000,
  );
  await closeDrawer();
  await sent(b, 'Le chat est la scène');
  check(
    await until(async () => (await a.frame.locator('.msg', { hasText: 'Le chat est la scène' }).count()) === 1, 8000),
    'unread: in the Chat activity, A sees B’s message on the stage',
  );
  check((await counter.count()) === 0, "unread: the Chat activity, the drawer closed: no badge on the header's button");
  await openDrawer();
  await sent(b, 'Toujours sur la scène');
  check(
    await until(async () => (await a.frame.locator('.msg', { hasText: 'Toujours sur la scène' }).count()) === 1, 8000),
    'unread: in the Chat activity, A sees B’s second message',
  );
  check(
    (await counter.count()) === 0 && (await tabCounter.count()) === 0,
    'unread: the Chat activity, the drawer open on Joueurs: no badge anywhere',
  );
}
