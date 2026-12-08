// The Navigateur's frame bypass and its fallbacks (openspec: add-browser-app, « Affichage forcé des sites qui refusent
// le cadre », « Adresses http, https d'abord »), on the harness's test sites (lib.mjs SITES, no network). A (the
// tracking given, not the access to every site): a site refusing the frame — its card with « Afficher quand même »,
// the card of the access to every site offered at this first refusal (« Fermer » kept: not back at the next refusal);
// an http address with an https version opened in https; an http-only one (its https version refused the connection)
// tried in http, blocked under the https page: the card says both, the open lock pill on red. B (the access to every
// site given, not the tracking): the session rule — the frames the panel itself navigates (its host as initiator), in
// its tab, X-Frame-Options and Content-Security-Policy removed — while the app is open, none once closed, read from the
// panel's page (an extension page: it has the API). The rule's effect on a real site can't be seen here: a response
// fulfilled by the harness (ctx.route) is not touched by the rules (measured on the real network: openspec
// add-browser-app, design.md « Affichage forcé »).
import { SITES, check, shot, until } from '../lib.mjs';

/** The Google search of `text`, as the Navigateur opens it (lib/address.ts). */
export const search = text => `https://www.google.com/search?${new URLSearchParams({ q: text, igu: '1' }).toString()}`;

const rules = frame => frame.evaluate(() => chrome.declarativeNetRequest.getSessionRules());

export async function bypassRuleIn(frame) {
  const [tab, host] = await frame.evaluate(async () => [(await chrome.tabs.getCurrent()).id, location.host]);
  return until(async () => {
    const r = await rules(frame);
    return (
      r.length === 1 &&
      r[0].id === tab &&
      `${r[0].condition.initiatorDomains}|${r[0].condition.resourceTypes}|${r[0].condition.tabIds}` ===
        `${host}|sub_frame|${tab}` &&
      r[0].action.responseHeaders.map(h => `${h.header}:${h.operation}`).join() ===
        'x-frame-options:remove,content-security-policy:remove'
    );
  });
}

export const bypassRuleGone = frame => until(async () => (await rules(frame)).length === 0);

const text = async loc => (await loc.textContent().catch(() => '')) ?? '';

/** A's steps: a refused site and the access's card; http addresses, https first. */
export async function refusedAndHttp({ a, pane, field, site, go }) {
  const card = pane.locator('.browser-failure-card'),
    sites = pane.getByRole('group', { name: 'Sites qui refusent l’affichage' });
  await go('refuse.test');
  check(
    (await until(async () => (await text(card)).includes('Ce site refuse d’être affiché ici'), 8000)) &&
      (await site.count()) === 0 &&
      (await card.getByRole('link', { name: 'Ouvrir dans un nouvel onglet' }).getAttribute('href')) ===
        `${SITES.refuse}/` &&
      (await field.inputValue()) === `${SITES.refuse}/` && // the https address refused, not the http one tried
      (await card.getByRole('button', { name: 'Afficher quand même' }).count()) === 1,
    'browser: a site refusing the frame (X-Frame-Options): the compatibility card, « Ouvrir dans un nouvel onglet », « Afficher quand même » (the access to every site not given)',
  );
  check(
    (await until(async () => (await sites.count()) === 1)) &&
      (await text(sites)).includes('Lire et modifier toutes vos données sur tous les sites') &&
      (await sites.getByRole('button', { name: 'Autoriser tous les sites' }).count()) === 1 &&
      !(await sites.evaluate(e => e.contains(document.activeElement))),
    'browser: the first refusal offers the access to every site (its own floating card, the focus not taken)',
  );
  await shot(a.page, '45d-browser-refused');
  await sites.getByRole('button', { name: 'Fermer', exact: true }).click();
  check(
    (await sites.count()) === 0 && (await field.evaluate(e => e === document.activeElement)),
    'browser: « Fermer » hides the access’s card, the focus back in the address field',
  );
  await go(`${SITES.refuse}/autre`);
  check(
    (await until(async () => (await text(card)).includes('Ce site refuse'), 8000)) && (await sites.count()) === 0,
    'browser: the access’s card closed is not back at the next refusal',
  );

  // http: https first
  await go(SITES.ok.replace('https:', 'http:'));
  check(
    (await until(async () => (await site.getAttribute('src').catch(() => '')) === `${SITES.ok}/`)) &&
      (await field.inputValue()) === `${SITES.ok}/` &&
      (await pane.getByRole('img', { name: 'Connexion sécurisée (https)' }).count()) === 1,
    'browser: an http address with an https version: opened in https (the closed lock)',
  );
  // an http-only site: its https version refused (connection), its http one blocked under the https page
  await go(`${SITES.plain}/`);
  check(
    (await until(async () => (await text(card)).includes('Une page http ne s’affiche pas ici'), 8000)) &&
      (await text(card)).includes('sa version sécurisée (https) n’a pas répondu') &&
      (await card.getByRole('link', { name: 'Ouvrir dans un nouvel onglet' }).getAttribute('href')) ===
        `${SITES.plain}/` &&
      (await pane.getByRole('img', { name: 'Connexion non sécurisée (http)' }).count()) === 1,
    'browser: an http-only site: https tried, then http, blocked under https: the card says both, the open lock pill',
  );
  const [hr, hg, hb] = (await pane.locator('.input-addon').evaluate(e => getComputedStyle(e).backgroundColor))
    .match(/\d+/g)
    .map(Number);
  check(hr > hg + 60 && hr > hb + 60, `browser: the http pill is on a red background (${hr},${hg},${hb})`);
  check(
    (await pane
      .getByRole('button', { name: 'Ajouter aux signets' })
      .locator('svg')
      .evaluate(e => getComputedStyle(e).fill)) === 'none',
    'browser: the ribbon is an outline when the address is not bookmarked',
  );
}

/** B's: the access to every site given, its card never offered (after the tracking's answer neither). */
export const noSitesCard = async pane =>
  (await pane.getByRole('group', { name: 'Sites qui refusent l’affichage' }).count()) === 0;
