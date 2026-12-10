// The banner of an evolution with four steps (openspec add-draw-motion decisions 36, 37; spec « Évolution : le bandeau
// et les étapes », « un amorti pour toute l'évolution »): a rectangle evolved then chained twice (steps on frames 1, 10,
// 19, 28); « ‹ Précédent » and « Suivant › », the step's name between them in this wide panel (« 2 », « 3 »; none on
// an end), « ◆ Début » / « Fin ◆ » next to the ends; Maj + Entrée on « Suivant › » to the Fin; the mouse held more than 2 s on « ‹ Précédent » to the Début; one ease chosen
// for the whole evolution, the banner saying it on every step.
import { check, shot, until } from '../lib.mjs';
import { evolvedRectangle, stepWords } from './motion.mjs';
import { counter, toHome } from './setup.mjs';

/** « Enchaîner » with the length it proposes (the passage before's, 9 frames). */
async function chainOnce(p, banner) {
  await banner.getByRole('button', { name: 'Enchaîner une évolution depuis la Fin' }).click();
  await p.frame
    .getByRole('dialog', { name: 'Enchaîner une évolution' })
    .getByRole('button', { name: 'Enchaîner', exact: true })
    .click();
}

export async function evolutionEase(p) {
  const { app, banner } = await evolvedRectangle(p);
  await chainOnce(p, banner);
  await until(async () => (await counter(app)) === '19 / 19');
  await chainOnce(p, banner);
  const group = banner.getByRole('group', { name: 'Étapes' });
  const words = () => stepWords(banner);
  const at = async (frame, text) => (await counter(app)) === `${frame} / 28` && (await words()) === text;
  check(
    await until(() => at(28, '‹ Précédent | Fin ◆')),
    `draw: four steps, on the Fin — « ${await words()} » (${await counter(app)})`,
  );
  const button = name => group.getByRole('button', { name, exact: true });
  check(
    (await button('‹ Précédent').getAttribute('data-tip')) === 'Étape d’avant — appui long ou Maj : le Début',
    'draw: « ‹ Précédent » says its long press in its tooltip',
  );
  await button('‹ Précédent').click();
  check(
    await until(() => at(19, '‹ Précédent | 3 | Fin ◆')),
    `draw: « ‹ Précédent » — the 3rd step, « ${await words()} » (${await counter(app)})`,
  );
  await button('‹ Précédent').click();
  check(
    await until(() => at(10, '◆ Début | 2 | Suivant ›')),
    `draw: « ‹ Précédent » again — the 2nd step, « ${await words()} » (${await counter(app)})`,
  );
  await shot(p.page, '84a-draw-step-nav');
  await button('Suivant ›').focus();
  await p.page.keyboard.press('Shift+Enter');
  check(
    await until(() => at(28, '‹ Précédent | Fin ◆')),
    `draw: Maj + Entrée on « Suivant › » — the Fin (${await counter(app)})`,
  );
  const back = await button('‹ Précédent').boundingBox();
  await p.page.mouse.move(back.x + back.width / 2, back.y + back.height / 2);
  await p.page.mouse.down();
  await p.page.waitForTimeout(2400);
  await p.page.mouse.up();
  await p.page.waitForTimeout(300);
  check(
    await until(() => at(1, '◆ Début | Suivant ›')),
    `draw: « ‹ Précédent » held 2 s — the Début, not the step before (« ${await words()} », ${await counter(app)})`,
  );
  check(
    (await button('◆ Début').getAttribute('aria-pressed')) === 'true',
    'draw: on the Début, « ◆ Début » is pressed',
  );

  // one ease for the whole evolution: chosen on the Début, the banner says it on every step
  await banner.getByRole('button', { name: /^Amorti : / }).click();
  await p.frame.getByRole('menuitemradio', { name: 'Ralentit' }).click();
  const said = [];
  for (const go of ['Suivant ›', 'Suivant ›', 'Fin ◆']) {
    await button(go).click();
    await p.page.waitForTimeout(150);
    said.push(await banner.getByRole('button', { name: /^Amorti : / }).getAttribute('aria-label'));
  }
  check(
    said.every(s => s === 'Amorti : Ralentit'),
    `draw: « Ralentit » chosen on the Début — every step says it (${said.join(', ')})`,
  );
  await toHome(p);
}
