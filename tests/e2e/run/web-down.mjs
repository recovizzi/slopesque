// A web game that no longer answers (openspec: web-integration, Page qui ne répond pas): a card instead of the frame —
// « Revoir l'adresse » for the host, « Réessayer » for all — and the frame back once it answers. Run after
// lowtideEffects() (Low Tide's address saved for the room, B hosts, back to the Chat).
import { WEB, check, shot, until } from '../lib.mjs';
import { say } from './helpers.mjs';

export async function webDown({ A, B, a, b }) {
  const game = r =>
    r.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><title>Low Tide</title><body>Low Tide (page de test)',
    });
  for (const P of [A, B]) {
    await P.ctx.unroute(`${WEB.ok}/**`);
    await P.ctx.route(`${WEB.ok}/**`, r => r.abort());
  }
  await say(b.frame, '/activity');
  await b.frame.locator('.act-tile', { hasText: 'Jeux web' }).click();
  await b.frame.locator('.act-format', { hasText: 'Low Tide' }).click();
  const card = f => f.locator('.web-down-card');
  check(
    await until(async () => (await card(a.frame).count()) === 1 && (await card(b.frame).count()) === 1, 15000),
    'a web game down: « Low Tide ne répond pas » instead of the frame, for everyone',
  );
  check(
    (await card(a.frame).textContent()).includes(WEB.ok.replace('https://', '')) &&
      (await card(b.frame).getByRole('button', { name: "Revoir l'adresse" }).count()) === 1 &&
      (await card(a.frame).getByRole('button', { name: "Revoir l'adresse" }).count()) === 0,
    "a web game down: its address; « Revoir l'adresse » for the host only",
  );
  await shot(a.page, '16e-web-down');
  check((await a.frame.locator('iframe.web-frame').count()) === 0, 'a web game down: no frame (no error page)');
  await A.ctx.unroute(`${WEB.ok}/**`);
  await A.ctx.route(`${WEB.ok}/**`, game);
  await card(a.frame).getByRole('button', { name: 'Réessayer' }).click();
  check(
    await until(async () => (await a.frame.locator('iframe.web-frame').count()) === 1, 10000),
    'a web game back: « Réessayer » shows it',
  );
  await B.ctx.unroute(`${WEB.ok}/**`);
  await B.ctx.route(`${WEB.ok}/**`, game);
  await say(b.frame, '/activity chat');
  await b.frame.locator('.chat-stage .chat').waitFor();
}
