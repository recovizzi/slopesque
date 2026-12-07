// The host's choice at the table (openspec: add-decks-app): Hugo, the host, picks Léa's trumps and back in « Partie »
// (the lists show the room's members' creations, Classique first); Léa reads the choice in hers. A Tarot deal: in
// both hands, the 12, the 1 (animated) and the Excuse wear Léa's pictures. A Trou du cul: the seats' backs are Léa's;
// she turns « Miroir » on in the middle of the deal: the deal keeps its backs, the next one shows the mirror. Léa
// takes the room off her list: the host's choice back to Classique, the next deal in Classique.
import { check, holds, until } from '../lib.mjs';
import { say } from '../page.mjs';
import { CLASSIC, PIRATES, frozenNames, pickBots, robotNames, robotsAt } from './bots.mjs';
import { toRoom } from '../apps.mjs';
import { both, narrow, openApp, pane } from './setup.mjs';

const ART = ['Atout 12', 'Atout 1', "L'Excuse"];
const drawer = frame => frame.locator('.drawer-right');

async function choose(frame, format) {
  await say(frame, '/activity');
  await frame.locator('.act-tile', { hasText: 'Cartes' }).click();
  await frame.locator('.act-format', { hasText: format }).click();
}
async function partie(frame) {
  await frame.locator('.bar .avatar').click();
  await drawer(frame).locator('.tab', { hasText: 'Partie' }).click();
}
const close = frame => drawer(frame).locator('[aria-label="Fermer"]').click();
/** In this hand: each trump drawn with a picture exactly when Léa's set has one for it. */
const handRight = frame =>
  frame
    .locator('.cg-hand .card-svg.trump')
    .evaluateAll(
      (svgs, art) => svgs.every(s => s.classList.contains('has-art') === art.includes(s.getAttribute('aria-label'))),
      ART,
    );
const backs = (frame, sel = '.seat-cards .card-svg.back') => frame.locator(sel).count();
const mirrored = frame => frame.locator('.seat-cards .card-svg.back g[transform="rotate(180 30 42)"]').count();
/** Seated once the table shows the game just chosen: a change of game frees every seat (openspec: fix-seating-order),
 *  so « Prendre une place » comes back — waited for, not looked at once (the switch may not be shown yet). */
async function seat(frame) {
  await frame.locator('.cg-watch [data-action="table-join"]').click({ timeout: 10000 });
  await frame.locator('.cg-watch [data-action="table-leave"]').waitFor();
}

export async function hostChoice({ H, h, g }) {
  const hf = h.frame,
    gf = g.frame;
  await choose(hf, 'Tarot');
  await partie(hf);
  const trumps = drawer(hf).getByRole('button', { name: /^Atouts : / });
  await trumps.click();
  const list = hf.getByRole('listbox', { name: 'Atouts' });
  check(
    (await until(async () => (await list.getByRole('option').count()) === 2)) &&
      (await list.getByRole('option').first().getAttribute('aria-label')) === 'Classique',
    "decks: the host's list of trumps — Classique, then Léa's set (from its first picture)",
  );
  await both(h, '61a-decks-partie-trumps');
  await list.getByRole('option', { name: /^Atouts de Léa, de Léa/ }).click();
  const backList = hf.getByRole('listbox', { name: 'Dos des cartes' });
  await drawer(hf)
    .getByRole('button', { name: /^Dos des cartes : / })
    .click();
  await backList.waitFor();
  await both(h, '61b-decks-partie-backs');
  await backList.getByRole('option', { name: 'Dos de Léa, de Léa' }).click();
  check(
    await until(
      async () =>
        (await drawer(hf)
          .getByRole('button', { name: /^Atouts : Atouts de Léa, de Léa/ })
          .count()) === 1 &&
        (await drawer(hf).getByRole('button', { name: 'Dos des cartes : Dos de Léa, de Léa' }).count()) === 1,
    ),
    "decks: the host chose Léa's trumps and back",
  );
  await both(h, '61c-decks-partie');
  await narrow(H, [['61c-decks-partie', fr => partie(fr)]]);
  await pickBots({ H, h }); // before the deal: the seated robots renamed at once
  await close(hf);
  await partie(gf);
  check(
    await until(async () => (await drawer(gf).locator('.dk-info', { hasText: 'Atouts de Léa' }).count()) === 1),
    "decks: Léa reads the host's choice in her « Partie »",
  );
  await drawer(gf).locator('.dk-info').scrollIntoViewIfNeeded();
  await both(g, '61d-decks-partie-guest');
  await close(gf);

  // ---- a Tarot deal: the hands wear Léa's trumps
  await seat(hf);
  await seat(gf);
  await hf.locator('[data-action="cards-deal"]').click();
  check(
    (await until(async () => (await gf.locator('.cg-hand .in-hand').count()) >= 18, 10000)) &&
      (await handRight(hf)) &&
      (await handRight(gf)),
    "decks: the Tarot deal — the 12, the 1 and the Excuse wear Léa's pictures in the hands, the other trumps Classique",
  );
  await both(g, '61e-decks-tarot');
  await robotNames({ H, h });
  await frozenNames({ h }); // dealt: the host's names chosen again wait for the next deal
}

export async function backsAtTable({ g, h, key }) {
  const hf = h.frame,
    gf = g.frame;
  await choose(hf, 'Trou du cul');
  await seat(hf);
  await seat(gf);
  await hf.locator('[data-action="cards-deal"]').click();
  check(
    (await until(async () => (await backs(gf, '.seat-cards .card-svg.back.has-art')) >= 1, 10000)) &&
      (await backs(hf, '.seat-cards .card-svg.back.has-art')) >= 1 &&
      (await mirrored(hf)) === 0,
    "decks: the Trou du cul — the seats' backs are Léa's",
  );
  await both(h, '62a-decks-tdc');
  const tdcRobots = await robotsAt(hf);
  check(
    tdcRobots.length > 0 && tdcRobots.every(n => PIRATES.includes(n)),
    `decks: the Trou du cul's robots wear Léa's names (${tdcRobots.join(', ')})`,
  );

  // « Miroir » turned on mid-deal: the deal keeps its backs
  await openApp(gf);
  const app = pane(gf);
  await app.getByRole('tab', { name: /^Dos de cartes/ }).click();
  await app.getByRole('button', { name: 'Dos de Léa', exact: true }).click();
  await app.getByRole('checkbox', { name: /^Miroir/ }).check();
  await app.getByRole('button', { name: 'Enregistrer' }).click();
  await app.getByRole('button', { name: 'Dos de Léa', exact: true }).waitFor();
  check(
    await holds(async () => (await mirrored(hf)) === 0, 1500),
    'decks: the back changed mid-deal — the deal keeps its backs',
  );
  await toRoom(gf);

  // the next deal shows the mirror
  await hf.getByRole('button', { name: 'Quitter la table' }).click();
  await gf.getByRole('button', { name: 'Quitter la table' }).click();
  check(
    await until(async () => (await hf.locator('.cg-results').count()) === 1, 60000),
    'decks: both left, the robots finished the deal',
  );
  await hf.locator('[data-action="table-join"]').click();
  await gf.locator('[data-action="table-join"]').click();
  await until(async () => (await hf.locator('[data-action="cards-deal"]').count()) === 1, 10000);
  await hf.locator('[data-action="cards-deal"]').click();
  check(
    await until(async () => (await mirrored(hf)) >= 1 && (await mirrored(gf)) >= 1, 10000),
    'decks: the next deal — the backs mirrored',
  );
  await both(h, '62b-decks-tdc-mirror');

  // both leave the table (the robots finish the deal), then Léa takes the room off her list: the host's choice back to
  // Classique, the next deal too
  await hf.getByRole('button', { name: 'Quitter la table' }).click();
  await gf.getByRole('button', { name: 'Quitter la table' }).click();
  await until(async () => (await hf.locator('.cg-results').count()) === 1, 60000);
  await gf.locator('.bar .avatar').click();
  await drawer(gf).locator('.tab', { hasText: 'Extension' }).click();
  await drawer(gf).locator('.room-row', { hasText: key }).getByRole('checkbox').click();
  await drawer(gf).getByRole('button', { name: 'Retirer' }).click();
  await gf.locator('.modal').getByRole('button', { name: 'Retirer' }).click();
  await partie(hf);
  check(
    await until(
      async () => (await drawer(hf).getByRole('button', { name: 'Dos des cartes : Classique' }).count()) === 1,
    ),
    "decks: Léa left — the host's back is Classique again",
  );
  check(
    (await drawer(hf)
      .getByRole('button', { name: /^Noms des robots : Classique/ })
      .count()) === 1,
    "decks: Léa left — the host's robots' names are Classique again",
  );
  await close(hf);
  const shown = await robotsAt(hf); // the deal's results still on the table: its robots keep Léa's names
  check(
    shown.length > 0 && shown.every(n => PIRATES.includes(n)),
    `decks: the deal's results shown — its robots keep their names until the next deal (${shown.join(', ')})`,
  );
  await hf.locator('[data-action="table-join"]').click();
  await until(async () => (await hf.locator('[data-action="cards-deal"]').count()) === 1, 10000);
  await hf.locator('[data-action="cards-deal"]').click();
  check(
    await until(
      async () => (await backs(hf)) >= 1 && (await backs(hf, '.seat-cards .card-svg.back.has-art')) === 0,
      10000,
    ),
    'decks: the next deal in Classique',
  );
  const classic = await robotsAt(hf);
  check(
    classic.length > 0 && classic.every(n => CLASSIC.includes(n)),
    `decks: the next deal — the robots wear Slopesque's names again (${classic.join(', ')})`,
  );
}
