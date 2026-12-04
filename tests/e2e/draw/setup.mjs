// Léa, alone in a room, and the steps every Dessin step shares: the app opened from the launcher, its pane, the
// editor's canvas, a shot.
import { player } from '../lib.mjs';
import { enter } from '../decks/setup.mjs';

export async function openPlayer(key) {
  const L = await player('light');
  const l = await enter(L, 'Léa', key);
  return { L, l };
}

export const pane = frame => frame.locator('.app-pane[data-app="draw"]');

/** Dessin opened from the launcher (or brought back from the rail when it is already open), its home or editor shown. */
export async function openApp(frame) {
  const onRail = frame.locator('.app-rail').getByRole('button', { name: /^Dessin/ });
  if (await onRail.count()) await onRail.click();
  else {
    await frame.locator('.app-rail').getByRole('button', { name: 'Applications', exact: true }).click();
    await frame.locator('.launcher').getByRole('button', { name: 'Dessin', exact: true }).click();
  }
  await pane(frame).locator('.dw-home, .dw-editor-host').first().waitFor();
}

/** The centre of an element in the page's coordinates (what the mouse takes). */
export async function centre(loc) {
  const b = await loc.boundingBox();
  return { x: b.x + b.width / 2, y: b.y + b.height / 2, w: b.width, h: b.height };
}
