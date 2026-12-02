// The poll steps with answers to choose or type: choices with pictures, free answers.
import { check, shot, until } from '../lib.mjs';
import { pollTools } from './tools.mjs';

// ---- 1. choices with pictures: an image, a sticker, a GIF, one without; nominative results
export async function picturePolls({ h, g, png }) {
  const { pollToChat, choices, closed, loaded } = pollTools({ h, g });
  const { gc, hc } = await pollToChat('Ton animal ?', 'choices', async () => {
    await choices(['Chien', 'Chat', 'Lapin', 'Poisson']);
    const plus = i => h.frame.locator(`.plus-wrap [data-action="choice-plus"][data-i="${i}"]`);
    const item = name => h.frame.locator('.choice-menu').getByRole('menuitem', { name, exact: true }); // in the open "+" menu
    await plus(0).click();
    const [file] = await Promise.all([h.page.waitForEvent('filechooser'), item('Image').click()]);
    await file.setFiles({ name: 'chien.png', mimeType: 'image/png', buffer: await png(h.frame, 500, 400, '#2a6f97') });
    await until(async () => (await h.frame.locator('.choice-thumb img').count()) === 1, 8000);
    await plus(1).click();
    await item('Sticker').click();
    await h.frame.locator('[data-action="choice-sticker-pick"][data-i="1"]').first().click();
    await plus(2).click();
    await item('GIF').click();
    await h.frame.locator('.gif-pop .gif-item .gif-send').first().click();
    check(
      await until(async () => (await h.frame.locator('.choice-thumb img').count()) === 3),
      'choices: an image, a sticker and a GIF on three choices',
    );
  });
  check(
    (await gc.locator('.poll-option').count()) === 4 &&
      (await gc.locator('.poll-option .option-pic img').count()) === 3,
    'choices in the chat: the 4 choices, 3 with their picture',
  );
  const shown = () =>
    gc
      .locator('.poll-option .option-pic img')
      .evaluateAll(xs =>
        xs.map(i => `${i.complete && i.naturalWidth > 0 ? 'ok' : 'NOT LOADED'} ${i.src.slice(0, 60)}`),
      );
  check(
    await until(async () => (await shown()).every(x => x.startsWith('ok')), 8000),
    `choices in the chat: Léa sees the 3 pictures (${(await shown()).join(' | ')})`,
  );
  await gc.locator('.poll-option .option-pic img').evaluateAll(xs =>
    xs.forEach(i => {
      i.__seen = true;
    }),
  );
  await gc.locator('.poll-option', { hasText: 'Chat' }).click();
  check(
    (await until(async () => (await gc.locator('.poll-option.on').textContent()).includes('Chat'))) &&
      (await gc.locator('.poll-option .option-pic img').evaluateAll(xs => xs.length === 3 && xs.every(i => i.__seen))),
    'choices: a click on a choice keeps the pictures as they are (no blink)',
  );
  await shot(g.page, '40a-chat-poll-choices');
  await gc.getByRole('button', { name: 'Valider ma réponse' }).click();
  await until(async () => (await gc.locator('.chat-poll-done').count()) === 1);
  check(
    (await gc.getByRole('button', { name: 'Terminer le sondage' }).count()) === 0,
    'choices: Léa cannot end it (only its author, the host who published it)',
  );
  await hc.getByRole('button', { name: 'Terminer le sondage' }).click();
  check(await closed(hc), 'choices: ended by its author');
  check(
    (await hc.locator('.bar-row.win').textContent()).includes('Chat') &&
      (await hc.locator('.bar-row.win').getAttribute('data-names')) === 'Léa',
    'choices: « Chat » first, hovering it says who (Léa)',
  );
  check(
    (await hc.locator('.bar-pic img').count()) === 3 &&
      (await until(() => loaded(hc))) &&
      (await until(() => loaded(gc))),
    'choices: the results keep the 3 pictures, loaded for both (image, sticker, GIF)',
  );
  await shot(h.page, '40b-chat-poll-choices-results');
}

// ---- 2. free answers, secret results: the host answers too; « Pizza ! » and « pizza » are the same answer
export async function freePolls({ h, g }) {
  const { pollToChat, closed } = pollTools({ h, g });
  const { gc, hc } = await pollToChat('On mange quoi ?', 'free', null, true);
  await hc.locator('[data-poll="free"]').fill('Pizza !');
  await hc.getByRole('button', { name: 'Valider ma réponse' }).click();
  check(
    await until(
      async () =>
        (await hc.locator('.chat-poll-done').count()) === 1 &&
        (await gc.locator('.chat-poll-goal').textContent()).startsWith('1 / 1 vote') &&
        (await gc.locator('.chat-poll-who').count()) === 0,
    ),
    'free: the host answers too; the others see 1 answer, not what (secret: not even who)',
  );
  await gc.locator('[data-poll="free"]').fill('pizza');
  await gc.locator('[data-poll="free"]').press('Enter');
  check(await closed(gc), 'free: Enter answers; closed when everyone answered');
  check(
    (await gc.locator('.answer-card').count()) === 1 &&
      (await gc.locator('.answer-card.win').textContent()).includes('×2'),
    'free: « Pizza ! » and « pizza » grouped (×2)',
  );
  check(
    (await gc.locator('[data-names]').count()) === 0 &&
      (await gc.locator('.chat-poll-pills').textContent()).includes('Résultats secrets'),
    "free: secret — nobody's name in the results",
  );
  await shot(g.page, '41-chat-poll-free-secret');
}
