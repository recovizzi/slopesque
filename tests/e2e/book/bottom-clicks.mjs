// Clicks low in a tall panel (R3-13): in a 780 × 720 panel, « Terminer » › PDF › Imprimeur puts the interior pages'
// download near the panel's bottom (y ≈ 680), where a real click was once seen not to reach the app. The cause was the
// test browser's, not the app's (player.mjs `roomyWindow`: headless Chromium dropped a click into the extension's frame
// in the viewport's bottom 140 px). Real mouse clicks (`page.mouse.click`, never a locator's click, which scrolls)
// on the panel's bottom rows, at its left, middle and right, all reach the app — the stapled and the perfect bound
// book, light and dark —, and the download, brought to the window's bottom edge, clicked there gives its file.
import { check, shot, until } from '../lib.mjs';
import { home, TITLE } from './binding.mjs';
import { chooseOutput, openFinish } from './outputs.mjs';
import { THICK } from './perfect.mjs';
import { panel } from './setup.mjs';

const EVENTS = ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click'];

/** Real clicks on the panel's bottom rows, kept from the app (its handlers never run): the ones it never received. */
async function lostClicks(p) {
  const box = await (await p.frame.frameElement()).boundingBox();
  await p.frame.evaluate(events => {
    const seen = (window.__seen = []);
    window.__stop = e => {
      if (e.type === 'click') seen.push(`${Math.round(e.clientX)},${Math.round(e.clientY)}`);
      e.stopImmediatePropagation();
      e.preventDefault();
    };
    for (const t of events) window.addEventListener(t, window.__stop, true);
  }, EVENTS);
  const sent = [];
  for (const x of [40, Math.round(box.width / 2), Math.round(box.width) - 40])
    for (let y = Math.round(box.height) - 120; y < box.height - 2; y += 6) {
      sent.push(`${x},${y}`);
      await p.page.mouse.click(box.x + x, box.y + y);
    }
  const seen = await p.frame.evaluate(events => {
    for (const t of events) window.removeEventListener(t, window.__stop, true);
    return window.__seen;
  }, EVENTS);
  return sent.filter(at => !seen.includes(at));
}

export async function bottomClicks(L) {
  for (const [title, binding] of [
    [TITLE, 'stapled'],
    [THICK, 'perfect bound'],
  ])
    for (const colors of ['light', 'dark']) {
      const p = await panel(L, { w: 780, h: 720, colors });
      await home(p.frame);
      const win = await openFinish(p.frame, title);
      await win.getByRole('button', { name: 'Suivant' }).click();
      await chooseOutput(win, 'PDF');
      await win.getByRole('button', { name: 'Imprimeur', exact: true }).click();
      const interior = win.getByRole('button', { name: /^Pages intérieures/ });
      await interior.waitFor();
      // the book bound as said: the report's line is its binding's (× 4 for a stapled book, 32 pages for a glued one)
      const said = binding === 'stapled' ? /il manque \d+ pages intérieures/ : /^(?![\s\S]*Moins de 32)/;
      const report = win.getByRole('region', { name: 'Rapport d’impression' });
      check(
        await until(async () => said.test(await report.innerText()), 10000),
        `book (780 × 720, ${binding}, ${colors}): the print report is a ${binding} book's`,
      );
      const lost = await lostClicks(p);
      check(
        !lost.length,
        `book (780 × 720, ${binding}, ${colors}): every real click on the panel’s bottom rows reaches the app (lost: ${lost.join(' ') || 'none'})`,
      );
      await shot(p.page, `R3-13-bottom-${binding.replace(' ', '-')}-${colors}-780`);
      if (binding === 'stapled' && colors === 'light') {
        await interior.evaluate(e => e.scrollIntoView({ block: 'end' })); // at the window's bottom edge
        const [frame, b] = [await (await p.frame.frameElement()).boundingBox(), await interior.boundingBox()];
        const y = b.y + b.height / 2;
        const done = p.page.waitForEvent('download', { timeout: 180000 }).then(
          d => d.suggestedFilename(),
          () => null,
        );
        await p.page.mouse.click(b.x + b.width / 2, y);
        const file = await done;
        check(
          y - frame.y > frame.height - 80 && /\.pdf$/.test(file ?? ''),
          `book (780 × 720): the interior pages’ download, ${Math.round(y - frame.y)} px down the panel, at the window’s bottom edge, clicked there — its file (${file})`,
        );
      }
      await p.page.close();
    }
}
