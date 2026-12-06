// The animated WebP of what is open (add-draw-motion, 9.3): the export window's « Télécharger » card, « WebP animé »,
// downloaded; its bytes read (VP8X animated flag, ANIM, one ANMF per frame) and decoded frame by frame by the panel's
// browser. The window is closed again.
import fs from 'node:fs';
import { check, until } from '../lib.mjs';
import { decodeFrames, parseWebp } from './files.mjs';
import { card, exportWindow, openExport } from './outputs.mjs';

/** The animated WebP of the project, parsed (`frames`, `durations`, `animated`, `loop`) and decoded (`decoded`). */
export async function animatedWebp(p) {
  const f = p.frame;
  await openExport(p);
  const out = card(f, 'Télécharger');
  await out.getByRole('group', { name: 'Format' }).getByRole('button', { name: 'WebP animé', exact: true }).click();
  const button = out.getByRole('button', { name: 'Télécharger', exact: true });
  await until(() => button.isEnabled(), 40000);
  const done = p.page.waitForEvent('download', { timeout: 60000 });
  await button.click();
  const bytes = fs.readFileSync(await (await done).path());
  const webp = parseWebp(bytes);
  const decoded = await decodeFrames(f, bytes, 'image/webp');
  await exportWindow(f).getByRole('button', { name: 'Fermer', exact: true }).click();
  await exportWindow(f).waitFor({ state: 'detached' });
  return { ...webp, decoded };
}

/** The checks shared by both: animated, `frames` ANMF chunks, decoded as that many frames, the picture changing. */
export function checkWebp(w, frames, what) {
  check(
    w.animated && w.frames === frames && w.loop === 0,
    `draw: ${what} — « WebP animé » is animated (VP8X), ${w.frames} ANMF of ${frames}, loop ${w.loop}`,
  );
  check(
    w.decoded.frames === frames && w.decoded.animated && w.decoded.changes >= 2,
    `draw: ${what} — the browser decodes ${w.decoded.frames} frames, ${w.decoded.changes} changes from one to the next`,
  );
}
