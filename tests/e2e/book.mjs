// End-to-end, Ma Petite Histoire (openspec add-book-app): Léa opens it from the launcher (ready: no switch), makes
// her first book, then two more; searches (« / », Ctrl+F) and filters them; sets her author's name in the Paramètres
// (the next new book takes it); downloads a book as a `.mph` and imports it back, a file that is no `.mph` refused;
// closes the panel and opens it again (the books, the book left open, kept on the device); works in the studio (pages,
// a text page written, a background, a cover, a version; normal and low panels; the page changed by every means, the
// studio never moving) and its holes (other sizes, extreme
// titles, Échap, the same book in two panels); and every screen in light and dark, at 360, 780 and 1280 px, and in a
// low panel; turns the automatic backup on; sees the welcome animation and the preview of a drawn book, the 3D engine's
// scenes in its test mode, and the engine in its lab (colours, a page held by hand, the dressing kept, the closed book
// settling after a turn; hard bound, stapled and perfect bound); imports sounds, puts them on pages and hears them in
// the preview; listens to a sound in the import window and chooses the page turn's own sound
// (book/page-turn-sound.mjs); finishes a book with a
// sound (« Terminer »: its presentation, its five outputs, each file read back by its structure) and opens the single
// file it downloaded in `file://`, offline, in Chromium and Firefox (and stapled and perfect bound fixtures: their binding read); goes
// through what the acceptance run found (book/recette.mjs); makes a drawn page a text page and uses the text's menus at
// every panel size, its level's controls over the text and « ✓ Terminé » in reach, light and dark
// (book/text-tools.mjs); compares Texte's points with the rich text's, draws text boxes, fills them and keeps their
// fitted size (book/text-box.mjs), writes with the caret seen at the page's zoom and the text's colour shown by its
// button, its window readable in both tones (book/text-colours.mjs); makes a « non relié » book and exports it
// (book/binding.mjs), a « dos carré collé » one, thick then thin (book/perfect.mjs); clicks low in a tall panel, all of them received (book/bottom-clicks.mjs);
// publishes it, a browser without the extension reading it, Hugo (another account) finding its name taken, then
// withdraws it (404); reads the books host's home book, no name of the game on it (book/home-book.mjs); last, in a book of
// her own, the page's editor (its theme, the rich text's bar on the same glass, « Insérer », a background's print fix),
// in another the Impression tab — « Vérifier » from the page's menu, an alert « Contrôlé » kept, given back
// (book/print-tab.mjs) —, and the contrast of every text and icon on its glass, measured in both tones and both themes (book/contrast.mjs). The
// steps are in book/.
import { player, startServer } from './lib.mjs';
import { createRoom, enter, finish } from './room.mjs';
import { firstBooks } from './book/home.mjs';
import { settings } from './book/settings.mjs';
import { mphRoundTrip } from './book/mph.mjs';
import { kept, sizes } from './book/sizes.mjs';
import { studio } from './book/studio.mjs';
import { noShift } from './book/shift.mjs';
import { titleMenu } from './book/title-menu.mjs';
import { pageEditor } from './book/page-editor.mjs';
import { edges } from './book/edges.mjs';
import { autoBackup, manifest } from './book/backups.mjs';
import { preview } from './book/preview.mjs';
import { lab } from './book/lab.mjs';
import { sounds } from './book/sound.mjs';
import { offlineTurn, pageTurnSound } from './book/page-turn-sound.mjs';
import { fixtureHtml, offline } from './book/offline.mjs';
import { outputs } from './book/outputs.mjs';
import { outputScreens } from './book/outputs-screens.mjs';
import { publish } from './book/publish.mjs';
import { homeBook } from './book/home-book.mjs';
import { recette } from './book/recette.mjs';
import { textTools } from './book/text-tools.mjs';
import { textBox } from './book/text-box.mjs';
import { textColours } from './book/text-colours.mjs';
import { glassContrast } from './book/contrast.mjs';
import { binding } from './book/binding.mjs';
import { perfect } from './book/perfect.mjs';
import { bottomClicks } from './book/bottom-clicks.mjs';
import { printTab } from './book/print-tab.mjs';

await startServer();
const key = createRoom('Ma Petite Histoire (e2e)');
manifest();
const L = await player('light', { downloads: true });
const l = await enter(L, 'Léa', key);

await firstBooks(l);
await settings(l);
await mphRoundTrip(l);
await kept(L, l);
await studio(L);
await noShift(L);
await titleMenu(L);
await edges(L);
await sizes(L);
await autoBackup(L);
await preview(L);
await lab();
await sounds(L);
await pageTurnSound(L);
await offline(fixtureHtml(), 'the fixture single file', { fixture: true });
await offline(fixtureHtml({ kind: 'softcover', finish: 'paper' }), 'the soft fixture single file', {
  fixture: true,
  binding: 'softcover',
});
await offline(fixtureHtml({ kind: 'perfectbound', finish: 'print' }), 'the perfect bound fixture single file', {
  fixture: true,
  binding: 'perfectbound',
});
const single = await outputs(L);
await offline(single, 'the downloaded single file');
await offlineTurn(single);
await outputScreens(L);
await recette(L);
await textTools(L);
await textBox(L);
await textColours(L);
await binding(L);
await perfect(L);
await bottomClicks(L);
const H = await player('light');
await enter(H, 'Hugo', key);
await publish(L, H);
await homeBook();
await pageEditor(L);
await printTab(L);
await glassContrast(L);

await finish(L, H);
