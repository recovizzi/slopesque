// A picture made into a project from the home (« Partir d’une image », a file chosen), then the eraser: « Effacer »
// takes pixels out (the layer says « gommé »), « Restaurer » over the same stroke brings them back — the board's
// pixels exactly as before, its soft edge too (no faint edge: spec « Gomme en masque »).
import { check, shot, until } from '../lib.mjs';
import { png } from '../run/helpers.mjs';
import { aroundCentre, boardArea, centre, differ, drag, fromFile, grab, layerDetails, tool, toHome } from './setup.mjs';

/** A project from a picture file (a plain PNG with a disc), the creation window taken as it comes. */
export const fromPicture = (p, name = 'carte.png', colour = '#7b2cbf') =>
  png(p.frame, 640, 480, colour).then(buffer => fromFile(p, { name, mimeType: 'image/png', buffer }));

export async function eraser(p) {
  const app = await fromPicture(p);
  const c = await centre(boardArea(app));
  check(
    await until(async () => (await app.locator('.draw-layer').count()) === 1),
    'draw: a picture chosen from the home becomes a project with one layer',
  );
  await app.locator('.draw-layer-pick').first().click();
  const clip = await aroundCentre(app, 150);
  const core = { x: Math.round(c.x - 143), y: Math.round(c.y - 60), width: 16, height: 120 }; // the stroke's middle
  const before = await grab(p, clip);
  const coreBefore = await grab(p, core);
  await tool(app, 'Gomme').click();
  // the stroke with its soft edge (40 px, hardness 70 %: some 20 px beyond its outline) inside the clip, its right
  // side whole, the tool already chosen
  const ring = { x: Math.round(c.x - 150), y: Math.round(c.y - 140), width: 60, height: 280 };
  const ringBefore = await grab(p, ring);
  // a stroke over the purple at the picture's left, clear of the white disc
  const strip = [
    { x: c.x - 135, y: c.y - 90 },
    { x: c.x - 135, y: c.y + 90 },
  ];
  await p.page.waitForTimeout(400); // the first stroke right after a screenshot would be lost
  await drag(p, strip, { steps: 12 });
  await p.page.waitForTimeout(300);
  const erased = await grab(p, clip);
  const coreErased = await grab(p, core);
  check(
    differ(before, erased) > 3000 && (await until(async () => (await layerDetails(app))[0]?.includes('gommé'))),
    `draw: the eraser takes pixels out of the picture — « gommé » (${differ(before, erased)} px differ)`,
  );
  await shot(p.page, '73d-draw-erased');
  await app.getByRole('group', { name: 'Gomme' }).getByRole('button', { name: 'Restaurer', exact: true }).click();
  await p.page.waitForTimeout(400);
  await drag(p, strip, { steps: 12 });
  await p.page.waitForTimeout(300);
  const restored = await grab(p, clip);
  check(
    differ(coreBefore, coreErased) > 800 && differ(coreBefore, await grab(p, core)) < 100,
    `draw: « Restaurer » brings the pixels back along the stroke (${differ(coreBefore, await grab(p, core))} of ${differ(coreBefore, coreErased)} px differ; ${differ(before, restored)} px differ around, the frame aside)`,
  );
  check(
    differ(ringBefore, await grab(p, ring)) < 10,
    `draw: « Restaurer » over the whole erased stroke gives the picture back exactly, no faint edge (${differ(ringBefore, await grab(p, ring))} px differ)`,
  );
  await shot(p.page, '73d2-draw-restored');
  await toHome(p);
}
