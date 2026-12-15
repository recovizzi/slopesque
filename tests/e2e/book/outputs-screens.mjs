// « Terminer »'s screens in light and dark, at 360, 780 and 1280 px and in a low panel (TESTS.md §5): its presentation,
// the outputs' list, then the single HTML, the printer's PDF (its report first) and « Publier en ligne » open — under
// 600 px, each in the list's place. A narrow window keeps its list one output at a time (« ‹ Toutes les sorties »).
import { check, shot, until } from '../lib.mjs';
import { chooseOutput, openFinish, SOUND_BOOK } from './outputs.mjs';
import { openBook, panel } from './setup.mjs';

const SIZES = [
  { w: 360, h: 620 },
  { w: 780, h: 620 },
  { w: 1280, h: 620 },
  { w: 780, h: 420, low: true },
];

export async function outputScreens(L) {
  for (const colors of ['light', 'dark'])
    for (const { w, h, low } of SIZES) {
      const p = await panel(L, { w, h, colors });
      const f = p.frame;
      const name = what => `95-book-finish-${what}-${w}${low ? `x${h}` : ''}-${colors}`;
      await openBook(f);
      const win = await openFinish(f, SOUND_BOOK);
      await until(async () => (await win.locator('.mph-preview.is-inset canvas').count()) === 1, 15000);
      await shot(p.page, name('presentation'));
      await win.getByRole('button', { name: 'Suivant' }).click();
      await shot(p.page, name('outputs'));
      await chooseOutput(win, 'Télécharger le livre \\(HTML\\)');
      if (w === 360)
        check(
          (await win.getByRole('button', { name: /^Livre numérique/ }).count()) === 0 &&
            (await win.getByRole('button', { name: 'Toutes les sorties' }).count()) === 1,
          'book outputs: at 360 px the output open takes the list’s place, « Toutes les sorties » to come back',
        );
      await shot(p.page, name('html'));
      await chooseOutput(win, 'PDF');
      await win.getByRole('button', { name: 'Imprimeur', exact: true }).click();
      await shot(p.page, name('pdf-print'));
      await chooseOutput(win, 'Publier en ligne');
      await shot(p.page, name('publish'));
      await p.page.close();
    }
}
