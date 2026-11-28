// The GIF window against what the server really has (openspec: external-services, Les GIF vérifiés de bout en bout
// selon les clés du serveur), its mode read once from /api/health. Without a key (the development server of the
// tests): the window says why, a search too, and the chat goes on. With keys (the local production stack): whatever
// the provider gives — never a given GIF —, the trending GIFs load, a common search finds some, the same search again
// is served by the Redis cache (seen in Redis), a nonsense search says « Aucun GIF » when the provider has none, and one
// GIF sent reaches B. A's window has no recent GIF yet: it opens on Tendances.
import { check, SERVER, until } from '../lib.mjs';
import { redisMonitor } from '../redis.mjs';
import { say } from './helpers.mjs';

// an answer: up to three providers in the server's chain, 5 s each at most (gif.service.ts), and the round trip
const ANSWER = 3 * 5000 + 3000;
const IMAGE = 10000; // a GIF file loaded from the provider's CDN
const COMMON = 'chat',
  NONSENSE = 'qxzjvkwpfh';
const text = l => l.textContent().catch(() => '');

async function openWindow(frame) {
  await frame.locator('[aria-label="Fichier, sticker, GIF, emoji"]').click();
  await frame.getByRole('menuitem', { name: 'GIF' }).click();
  const pop = frame.locator('.gif-pop');
  const field = pop.getByRole('searchbox', { name: 'Rechercher un GIF' });
  const tab = () => text(pop.locator('[role="tab"][aria-selected="true"]'));
  const status = () => text(pop.locator('.gif-status'));
  const count = () => pop.locator('.gif-item').count();
  /** The window answered: no longer loading, GIFs or a line saying why there are none. */
  const answered = async () => (await status()) !== 'Chargement…' && ((await count()) > 0 || !!(await status()));
  /** The first GIF of the grid whose image loaded (-1: none). */
  const loaded = () =>
    pop.locator('.gif-item img').evaluateAll(imgs => imgs.findIndex(i => i.complete && i.naturalWidth > 0));
  /** Searches `q` from Tendances (the field emptied first): the tab says « Résultats » with the list emptied in the same
   *  render, so what the grid shows next is this search's answer, never the one before. */
  async function search(q) {
    await field.fill('');
    await field.press('Enter');
    if (!(await until(async () => (await tab()) === 'Tendances'))) return false;
    await field.fill(q);
    await field.press('Enter');
    return (await until(async () => (await tab()) === 'Résultats')) && until(answered, ANSWER);
  }
  return { pop, tab, status, count, answered, loaded, search };
}

export async function gifs({ a, b }) {
  const mode = (await (await fetch(`${SERVER}/api/health`)).json()).services.gifs;
  console.log(`GIF: services.gifs = ${mode}`);
  if (mode === 'configured') await withKeys({ a, b });
  else await withoutKey({ a, b });
}

async function withoutKey({ a, b }) {
  const w = await openWindow(a.frame);
  check(await until(async () => (await w.status()).includes('aucune clé')), 'GIF without a key: the window says why');
  check(
    (await w.search(COMMON)) && (await w.status()).includes('aucune clé') && (await w.count()) === 0,
    'GIF without a key: a search says it too',
  );
  await a.page.keyboard.press('Escape');
  await say(a.frame, 'pas de GIF, le chat marche');
  check(
    await until(async () => (await b.frame.locator('.msg', { hasText: 'pas de GIF, le chat marche' }).count()) === 1),
    'GIF without a key: the chat goes on (a message reaches B)',
  );
}

// a line of `redis-cli monitor`: `<time> [<db> <client>] "get" "gif:KLIPY:chat:0"` (a set: the value and its TTL after)
const key = (verb, q) => new RegExp(`\\] "${verb}" "gif:[^:"]+:${q}:0"`, 'i');
const down = /\] "set" "gif:down:/i;

async function withKeys({ a, b }) {
  const redis = await redisMonitor();
  const w = await openWindow(a.frame);
  check(
    (await until(async () => (await w.tab()) === 'Tendances' && (await w.answered()), ANSWER)) && (await w.count()) > 0,
    `GIF with keys: the trending GIFs listed (« ${await w.status()} » under them)`,
  );
  check(
    await until(async () => (await w.loaded()) >= 0, IMAGE),
    'GIF with keys: a trending GIF loads from the provider',
  );
  check(
    /^GIF via (KLIPY|GIPHY)$/.test(await text(w.pop.locator('.gif-credit'))),
    'GIF with keys: the provider credited',
  );

  check((await w.search(COMMON)) && (await w.count()) > 0, `GIF with keys: « ${COMMON} » finds GIFs`);
  await redis.sync();
  const first = redis.lines.some(l => key('set', COMMON).test(l)) ? 'asked to the provider' : 'already in the cache';
  console.log(`GIF: the first « ${COMMON} » ${first}`);

  check(await w.search(NONSENSE), `GIF with keys: « ${NONSENSE} » answered`);
  const none = (await w.count()) === 0,
    said = await w.status();
  check(
    none ? said === `Aucun GIF pour « ${NONSENSE} ».` : !/clé|ne répond pas/.test(said),
    none
      ? `GIF with keys: « ${NONSENSE} », no GIF — said`
      : `GIF with keys: « ${NONSENSE} », the provider still gave ${await w.count()} (accepted)`,
  );

  // the same search again: the server reads the page in Redis and neither stores it again (a provider's answer) nor
  // marks a provider down (a failed request)
  await redis.sync();
  const from = redis.lines.length;
  check((await w.search(COMMON)) && (await w.count()) > 0, `GIF with keys: « ${COMMON} » again, GIFs again`);
  await redis.sync();
  const again = redis.lines.slice(from);
  check(
    again.some(l => key('get', COMMON).test(l)) && !again.some(l => key('set', COMMON).test(l) || down.test(l)),
    `GIF with keys: « ${COMMON} » again served by the cache (read in Redis, no request to the provider)`,
  );

  check(await until(async () => (await w.loaded()) >= 0, IMAGE), `GIF with keys: a GIF of « ${COMMON} » loads`);
  await w.pop
    .locator('.gif-item .gif-send')
    .nth(await w.loaded())
    .click();
  check(
    await until(async () => (await a.frame.locator('.attach-bar img').count()) === 1),
    'GIF with keys: the one picked waits above the field',
  );
  await say(a.frame, 'un GIF trouvé');
  const box = b.frame.locator('.msg', { hasText: 'un GIF trouvé' }).locator('.msg-gif-box');
  check(
    await until(
      async () =>
        (await box.count()) === 1 && (await box.locator('img.msg-gif').evaluate(i => i.complete && i.naturalWidth > 0)),
      IMAGE,
    ),
    'GIF with keys: sent by A, B loads it from the provider',
  );
  await redis.sync();
  const asked = redis.lines.filter(l => /\] "set" "gif:(?!down:)/i.test(l)).length;
  console.log(`GIF: ${asked} answer(s) of a provider stored (as many requests to the providers) in this step`);
  redis.stop();
}
