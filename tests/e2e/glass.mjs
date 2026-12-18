// The interface's glass tone, switched by the editors' theme button: « sombre » (dark) or « givrée » (frost). The
// tone is read from `data-glass` on the element `root` (a selector inside `app`) that wears it.
import { until } from './lib.mjs';

/** The theme button, its name saying the tone it leaves for. */
export const themeButton = app => app.getByRole('button', { name: /^Interface (sombre|givrée) — passer/ });

/** The tone (`dark`, `frost`) the element `root` of `app` wears. */
export const toneOf = (app, root) => app.locator(root).getAttribute('data-glass');

/** The tone set to `tone` by the theme button (from wherever it is); true once `root` wears it. */
export async function setTone(app, tone, root) {
  if ((await toneOf(app, root)) !== tone) await themeButton(app).click();
  return until(async () => (await toneOf(app, root)) === tone);
}
