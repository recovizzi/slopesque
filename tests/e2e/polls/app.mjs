// The poll as a personal application (openspec: add-poll-app): any player posts one straight into the chat. Sending
// from the app's composer is run/apps-poll.mjs (the run suite); here Léa — not the host — posts several polls through
// the intent itself, `poll:post`, over a Socket.IO connection of her own account (her code, read from her device's
// storage): the very intent the composer sends, its settings set exactly. Everything else happens in the panels: the card's pills, its author, the way to its
// minimum, my answer kept in view, who answered (not when secret), « Terminer » for its author only (not the host),
// closed validated or not; the choices and the gradient answered at the keyboard; two polls open at once; a 2D
// gradient of 8 long propositions in a panel 360 px wide.
import { PROTOCOL_VERSION } from '@slopesque/shared';
import { io } from 'socket.io-client';
import { SERVER, check, shot, until } from '../lib.mjs';
import { inside, overflows, scheme } from '../run/helpers.mjs';
import { pollTools } from './tools.mjs';

/** A Socket.IO connection of the player's own account (his panel's code), in the room. */
async function connectAs(P, key) {
  const { 'slp-device': device } = await P.sw.evaluate(() => chrome.storage.local.get('slp-device'));
  const s = io(SERVER, {
    auth: { code: device.code, protocol: PROTOCOL_VERSION, version: '0.1.0' },
    transports: ['websocket'],
    forceNew: true,
  });
  await new Promise(r => s.once('hello', r));
  const joined = await s.emitWithAck('room:join', { key, after: null });
  if (!joined.ok) throw new Error(joined.error);
  return s;
}
const post = (s, over) =>
  s.emitWithAck('poll:post', {
    kind: 'choices',
    choices: [],
    pics: [],
    seconds: 300,
    secret: false,
    min: null,
    ...over,
  });

const card = (f, question) => f.locator('.chat-stage .chat-poll', { hasText: question });
const pills = c => c.locator('.chat-poll-pills .tag').allTextContents();
const said = (c, sel) => c.locator(sel).textContent();

export async function appPolls({ G, H, h, g, key }) {
  const lea = await connectAs(G, key);
  const { clickGradient } = pollTools({ h, g });
  // ---- two polls of Léa's at once: choices (a minimum of 2), a secret 2D gradient (the default minimum)
  const q1 = 'Où on mange vendredi ?',
    q2 = "L'ambiance de la soirée de samedi ?";
  const p1 = await post(lea, {
    question: q1,
    choices: ['🍕 Pizzeria', '🍣 Japonais', 'Crêperie'],
    pics: [null, null, null],
    min: 2,
  });
  const p2 = await post(lea, {
    kind: 'gradient',
    question: q2,
    choices: ['Calme', 'Jeux', 'Fête', 'Film'],
    seconds: 900,
    secret: true,
  });
  check(p1.ok && p2.ok, `Léa (not the host) posts two polls straight into the chat (${p1.error ?? p2.error ?? 'ok'})`);
  const [hc1, gc1, hc2, gc2] = [card(h.frame, q1), card(g.frame, q1), card(h.frame, q2), card(g.frame, q2)];
  check(
    await until(async () => (await hc1.count()) === 1 && (await hc2.count()) === 1 && (await gc2.count()) === 1, 8000),
    'both polls open in the chat at once, for both players',
  );
  check(
    (await said(hc1, '.chat-poll-by')) === 'Sondage de Léa · Choix définis' &&
      (await said(gc1, '.chat-poll-by')) === 'Ton sondage · Choix définis' &&
      (await said(hc2, '.chat-poll-by')) === 'Sondage de Léa · Gradient 2D',
    'its author and its kind: « Sondage de Léa » for Hugo, « Ton sondage » for her',
  );
  const [s1, s2] = [await pills(hc1), await pills(hc2)];
  check(
    s1.join('|') === 'Durée 5 min|Nominatif|Minimum 2 votes' &&
      s2.join('|') === 'Durée 15 min|Résultats secrets|Minimum 1 vote',
    `every setting as a pill from the start (${s1.join(', ')} / ${s2.join(', ')})`,
  );
  check(
    (await said(hc1, '.chat-poll-goal')) === '0 / 2 votes pour valider · 2 attendus',
    'the way to its minimum: « 0 / 2 votes pour valider · 2 attendus »',
  );
  check(
    (await hc1.getByRole('button', { name: 'Terminer le sondage' }).count()) === 0 &&
      (await gc1.getByRole('button', { name: 'Terminer le sondage' }).count()) === 1,
    '« Terminer » for its author only: not for Hugo, the host',
  );
  await hc1.scrollIntoViewIfNeeded();
  await shot(h.page, '46a-app-poll-choices');
  await gc1.scrollIntoViewIfNeeded();
  await shot(g.page, '46a-app-poll-choices-dark');

  // ---- Hugo answers the choices at the keyboard: his answer stays in view; Léa sees who answered
  await hc1.getByRole('radio').first().focus();
  await h.page.keyboard.press('ArrowRight');
  await h.page.keyboard.press('Enter');
  const japonais = hc1.getByRole('radio', { name: /Japonais/ });
  check(
    await until(
      async () =>
        (await japonais.getAttribute('aria-checked')) === 'true' &&
        (await japonais.isDisabled()) &&
        (await hc1.locator('.chat-poll-done').count()) === 1,
    ),
    'choices at the keyboard (→, Entrée): his answer « Japonais » stays checked once sent',
  );
  check(
    await until(
      async () =>
        (await said(gc1, '.chat-poll-who')) === 'Hugo ✓' &&
        (await said(gc1, '.chat-poll-goal')) === '1 / 2 votes pour valider · 2 attendus',
    ),
    'Léa sees who answered (Hugo ✓, not what) and 1 / 2 votes',
  );
  await shot(h.page, '46b-app-poll-choices-answered');

  // ---- the secret gradient: Léa places her point with the arrows, Entrée; Hugo sees the count, not who
  const slider = gc2.getByRole('slider');
  await gc2.scrollIntoViewIfNeeded();
  await shot(g.page, '47a-app-poll-gradient-dark');
  await slider.focus();
  for (let i = 0; i < 3; i++) await g.page.keyboard.press('ArrowRight');
  check(
    /^Jeux : \d+ %$/.test((await slider.getAttribute('aria-valuetext')) ?? '') &&
      (await gc2.locator('.g-dot.is-pending').count()) === 1,
    `gradient at the keyboard: 3 × → from the centre, towards « Jeux » (${await slider.getAttribute('aria-valuetext')})`,
  );
  await g.page.keyboard.press('Enter');
  check(
    await until(
      async () =>
        (await gc2.locator('.g-dot.is-mine').count()) === 1 && (await gc2.locator('[role="slider"]').count()) === 0,
    ),
    'gradient: Entrée sends it, her point stays in view (hers, no longer movable)',
  );
  check(
    await until(
      async () =>
        (await said(hc2, '.chat-poll-goal')) === '1 / 1 vote pour valider · 2 attendus' &&
        (await hc2.locator('.chat-poll-who').count()) === 0 &&
        (await hc2.locator('.chat-poll-pills .tag.ok').count()) === 1,
    ),
    'secret: Hugo sees 1 vote, not who; the minimum reached, its pill green',
  );
  check(
    (await hc2.evaluate(e => e.classList.contains('is-open'))) &&
      (await gc2.evaluate(e => e.classList.contains('is-open'))) &&
      (await gc2.locator('.chat-poll-pills .tag.ok').count()) === 1,
    'the minimum reached only validates: the poll stays open until Hugo, the other expected voter, answers',
  );
  await shot(g.page, '47b-app-poll-gradient-answered-dark');
  await hc2.scrollIntoViewIfNeeded();
  await shot(h.page, '47b-app-poll-gradient-answered');

  // ---- Léa ends her choices under its minimum: closed, results shown, not validated
  await gc1.getByRole('button', { name: 'Terminer le sondage' }).click();
  check(
    await until(
      async () =>
        (await said(hc1, '.chat-poll-count')) === 'Terminé · 1 réponse · non validé : il a manqué des votes (1 sur 2)',
    ),
    'ended by its author under its minimum: « non validé : il a manqué des votes (1 sur 2) »',
  );
  check(
    (await hc1.locator('.bar-row').count()) === 3 &&
      (await hc1.locator('.bar-row.win').textContent()).includes('Japonais') &&
      (await h.frame.locator('.msg', { hasText: 'non validé, il a manqué des votes (1 sur 2)' }).count()) === 1,
    'its results still shown (« Japonais » first), the chat says it was not validated',
  );
  await hc1.scrollIntoViewIfNeeded();
  await shot(h.page, '46c-app-poll-not-validated');
  await gc1.scrollIntoViewIfNeeded();
  await shot(g.page, '46c-app-poll-not-validated-dark');

  // ---- Hugo answers the gradient: everyone answered, closed, validated
  await clickGradient(hc2, 4, [-0.5, 0]);
  await hc2.getByRole('button', { name: 'Valider ma réponse' }).click();
  check(
    await until(
      async () => (await said(gc2, '.chat-poll-count')) === 'Terminé · 2 réponses · validé (minimum 1 atteint)',
    ),
    'everyone answered: closed, « validé (minimum 1 atteint) »',
  );
  check(
    (await gc2.locator('.poll-temps li').count()) === 4 && (await gc2.locator('[data-names]').count()) === 0,
    'its 4 temperatures, nobody named (secret)',
  );
  const names = async c =>
    (await c.locator('.chat-poll-panel').textContent()).replace(/Ton sondage|Sondage de Léa/, '');
  check(
    (await gc2.locator('.chat-poll-who').count()) === 0 &&
      (await hc2.locator('.chat-poll-who').count()) === 0 &&
      (await hc2.locator('[data-names]').count()) === 0 &&
      !(await names(gc2)).includes('Hugo') &&
      !(await names(hc2)).includes('Hugo') &&
      !(await names(gc2)).includes('Toi'),
    'secret, closed: no chip, no name, no tooltip, not even for its author (Léa) or for the one who voted (Hugo)',
  );
  await gc2.scrollIntoViewIfNeeded();
  await shot(g.page, '47c-app-poll-validated-dark');
  await hc2.scrollIntoViewIfNeeded();
  await shot(h.page, '47c-app-poll-validated');

  // ---- 360 px: a 2D gradient of 8 long propositions, readable, nothing beyond the card
  const q3 = 'Où partir en vacances cet été ?';
  const long = [
    'Grand nord sauvage',
    'Côte est ensoleillée',
    'Est et ses montagnes',
    'Sud-est et ses îles',
    'Sud profond et chaud',
    'Sud-ouest gastronomique',
    'Ouest et ses plages',
    'Nord-ouest pluvieux',
  ];
  check((await post(lea, { kind: 'gradient', question: q3, choices: long })).ok, 'a gradient of 8 long propositions');
  const narrow = await H.open({ w: 360, h: 620 });
  const nc = card(narrow.frame, q3);
  check(
    await until(async () => (await nc.locator('svg.g2').count()) === 1, 15000),
    '360 px: the card in a narrow panel',
  );
  await nc.scrollIntoViewIfNeeded();
  const labels = await nc.locator('svg.g2').evaluate(svg => {
    const box = svg.closest('.chat-poll-panel').getBoundingClientRect();
    const rs = [...svg.querySelectorAll('.g-label')].map(t => t.getBoundingClientRect());
    const out = rs.filter(r => r.left < box.left || r.right > box.right).length;
    let overlap = 0;
    for (let i = 0; i < rs.length; i++)
      for (let j = i + 1; j < rs.length; j++) {
        const [a, b] = [rs[i], rs[j]];
        if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) overlap++;
      }
    return { n: rs.length, out, overlap, size: Math.min(...rs.map(r => r.height)) };
  });
  const wide = await overflows(narrow.frame, '.chat-stage');
  check(
    labels.n === 8 && labels.out === 0 && labels.overlap === 0 && labels.size >= 9 && wide.length === 0,
    `360 px: 8 labels inside the card, none over another, readable (${JSON.stringify(labels)}; ${wide.join(', ') || 'nothing beyond'})`,
  );
  check(await inside(nc.getByRole('button', { name: 'Valider ma réponse' })), '360 px: its button inside the panel');
  await shot(narrow.page, '48-app-poll-360');
  check(await scheme(narrow, 'dark'), '360 px: the dark theme');
  await shot(narrow.page, '48-app-poll-360-dark');
  await narrow.page.close();
  await h.page.bringToFront();
  await card(g.frame, q3).getByRole('button', { name: 'Terminer le sondage' }).click();
  await until(async () => (await said(card(h.frame, q3), '.chat-poll-count'))?.startsWith('Terminé'));
  lea.close();
}
