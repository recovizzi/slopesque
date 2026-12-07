// The steps the Propositions run shares: the app opened, a proposition written, its crowns.
import { launch } from '../apps.mjs';

export const pane = frame => frame.locator('.app-pane[data-app="proposals"]');
export const card = (frame, title) => pane(frame).locator('.proposal-card', { hasText: title });
export const note = loc => loc.locator('.proposal-note').textContent();
export const text = loc => loc.textContent().catch(() => '');

/** The app opened from the launcher, or brought back from the rail when it is already open. */
export async function openApp(frame) {
  await launch(frame, 'Propositions');
  await pane(frame).locator('.proposal-app, .empty-state').first().waitFor({ timeout: 15000 });
}
/** « Nouvelle proposition » opened (unless the editor is), the title and the body typed, then `@name` taken from the suggestions. */
export async function write(frame, title, body, mentioned) {
  const app = pane(frame);
  if (!(await app.locator('.proposal-top-title').count()))
    await app.getByRole('button', { name: 'Nouvelle proposition' }).first().click();
  await app.getByPlaceholder('Titre (obligatoire)').fill(title);
  const ed = app.locator('.rt-editor');
  await ed.click();
  await ed.pressSequentially(body);
  if (mentioned) {
    await ed.pressSequentially(` @${mentioned.slice(0, 2)}`);
    await frame.locator('.emoji-suggest li').first().waitFor();
    await ed.press('Tab');
  }
}
/** « Publier » clicked, the list back. */
export async function publish(frame) {
  await pane(frame).getByRole('button', { name: 'Publier', exact: true }).click();
  await pane(frame).locator('.proposal-app').waitFor();
}
/** My crowns on `title`, by the keys: the digit, then Entrée gives it. */
export async function rate(frame, title, digit, scope = pane(frame)) {
  const s = scope.getByRole('slider', { name: `Ton envie pour « ${title} »` });
  await s.focus();
  await s.press(digit);
  await s.press('Enter');
}
/** The reader closed. */
export async function closeReader(p) {
  await p.frame
    .locator('.reader')
    .getByRole('button', { name: 'Fermer' })
    .click()
    .catch(() => p.page.keyboard.press('Escape'));
  await p.frame.locator('.reader').waitFor({ state: 'detached' });
}
/** The cards and intertitles of the list, in order: their titles, and « — » for the intertitle. */
export const order = frame =>
  pane(frame)
    .locator('.proposal-card, .proposal-section')
    .evaluateAll(els =>
      els.map(e => (e.classList.contains('proposal-section') ? '—' : e.querySelector('.proposal-title')?.textContent)),
    );
