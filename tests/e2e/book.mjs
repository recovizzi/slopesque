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
// steps are in book/, run from the table below: `node book.mjs --only <step>[,<step>]` runs some alone, each after
// what it `needs` (steps.mjs); a step's name is its function's (`offline`'s fixtures: `offlineFixture`, `offlineSoft`,
// `offlinePerfect`).
import { player, startServer } from './lib.mjs';
import { createRoom, enter, finish } from './room.mjs';
import { runSteps } from './steps.mjs';
import { firstBooks, threeBooks } from './book/home.mjs';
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
import { outputs, singleFile, soundBookSeed } from './book/outputs.mjs';
import { outputScreens } from './book/outputs-screens.mjs';
import { publish } from './book/publish.mjs';
import { homeBook } from './book/home-book.mjs';
import { recette } from './book/recette.mjs';
import { textTools } from './book/text-tools.mjs';
import { textBox } from './book/text-box.mjs';
import { textColours } from './book/text-colours.mjs';
import { glassContrast } from './book/contrast.mjs';
import { binding, stapledBook } from './book/binding.mjs';
import { perfect, thickBook } from './book/perfect.mjs';
import { bottomClicks } from './book/bottom-clicks.mjs';
import { printTab } from './book/print-tab.mjs';
import { openBook } from './book/setup.mjs';

/** What the steps need, built once: the server, the room, Léa (her first panel `l` kept: the first steps play in it)
 *  and Hugo; the products a step needs from an earlier one, seeded when that one does not run (`makes` below). */
const SETUPS = {
  server: { build: () => startServer() },
  room: { needs: ['server'], build: () => createRoom('Ma Petite Histoire (e2e)') },
  lea: {
    needs: ['room'],
    build: async ({ room }) => {
      const L = await player('light', { downloads: true });
      return { L, l: await enter(L, 'Léa', room) };
    },
  },
  // Léa first: she is the room's host, as in the whole suite
  hugo: {
    needs: ['room', 'lea'],
    build: async ({ room }) => {
      const H = await player('light');
      await enter(H, 'Hugo', room);
      return H;
    },
  },
  /** Ma Petite Histoire open on its home in Léa's first panel. */
  bookHome: { needs: ['lea'], build: ({ lea }) => openBook(lea.l.frame) },
  /** The three books of the home (`BOOKS`), made there. */
  books: { needs: ['lea', 'bookHome'], build: ({ lea }) => threeBooks(lea.l) },
  /** « Pipo en forêt », the sample with an ambience and its own page turn. */
  soundBook: { needs: ['lea'], build: ({ lea }) => soundBookSeed(lea.L) },
  /** Its single HTML, downloaded (a file's path). */
  single: { needs: ['lea', 'soundBook'], build: ({ lea }) => singleFile(lea.L) },
  /** « Le petit journal », stapled, 14 interior pages; « Le grand recueil », perfect bound, 80. */
  stapled: { needs: ['lea'], build: ({ lea }) => stapledBook(lea.L) },
  thick: { needs: ['lea'], build: ({ lea }) => thickBook(lea.L) },
};

const STEPS = [
  { name: 'manifest', run: () => manifest() },
  { name: 'firstBooks', needs: ['lea'], makes: ['bookHome', 'books'], run: ({ lea }) => firstBooks(lea.l) },
  { name: 'settings', needs: ['lea', 'bookHome'], run: ({ lea }) => settings(lea.l) },
  { name: 'mphRoundTrip', needs: ['lea', 'books'], run: ({ lea }) => mphRoundTrip(lea.l) },
  { name: 'kept', needs: ['lea', 'books'], run: ({ lea }) => kept(lea.L, lea.l) },
  { name: 'studio', needs: ['lea', 'books'], run: ({ lea }) => studio(lea.L) },
  { name: 'noShift', needs: ['lea', 'books'], run: ({ lea }) => noShift(lea.L) },
  { name: 'titleMenu', needs: ['lea', 'books'], run: ({ lea }) => titleMenu(lea.L) },
  { name: 'edges', needs: ['lea', 'books'], run: ({ lea }) => edges(lea.L) },
  { name: 'sizes', needs: ['lea', 'books'], run: ({ lea }) => sizes(lea.L) },
  { name: 'autoBackup', needs: ['lea', 'books'], run: ({ lea }) => autoBackup(lea.L) },
  { name: 'preview', needs: ['lea'], run: ({ lea }) => preview(lea.L) },
  { name: 'lab', run: () => lab() },
  { name: 'sounds', needs: ['lea'], run: ({ lea }) => sounds(lea.L) },
  { name: 'pageTurnSound', needs: ['lea'], run: ({ lea }) => pageTurnSound(lea.L) },
  {
    name: 'offlineFixture',
    run: () => offline(fixtureHtml(), 'the fixture single file', { fixture: true }),
  },
  {
    name: 'offlineSoft',
    run: () =>
      offline(fixtureHtml({ kind: 'softcover', finish: 'paper' }), 'the soft fixture single file', {
        fixture: true,
        binding: 'softcover',
      }),
  },
  {
    name: 'offlinePerfect',
    run: () =>
      offline(fixtureHtml({ kind: 'perfectbound', finish: 'print' }), 'the perfect bound fixture single file', {
        fixture: true,
        binding: 'perfectbound',
      }),
  },
  { name: 'outputs', needs: ['lea'], makes: ['soundBook', 'single'], run: ({ lea }) => outputs(lea.L) },
  { name: 'offline', needs: ['single'], run: ({ single }) => offline(single, 'the downloaded single file') },
  { name: 'offlineTurn', needs: ['single'], run: ({ single }) => offlineTurn(single) },
  { name: 'outputScreens', needs: ['lea', 'soundBook'], run: ({ lea }) => outputScreens(lea.L) },
  { name: 'recette', needs: ['lea'], run: ({ lea }) => recette(lea.L) },
  { name: 'textTools', needs: ['lea'], run: ({ lea }) => textTools(lea.L) },
  { name: 'textBox', needs: ['lea'], run: ({ lea }) => textBox(lea.L) },
  { name: 'textColours', needs: ['lea'], run: ({ lea }) => textColours(lea.L) },
  { name: 'binding', needs: ['lea'], makes: ['stapled'], run: ({ lea }) => binding(lea.L) },
  { name: 'perfect', needs: ['lea', 'stapled'], makes: ['thick'], run: ({ lea }) => perfect(lea.L) },
  { name: 'bottomClicks', needs: ['lea', 'stapled', 'thick'], run: ({ lea }) => bottomClicks(lea.L) },
  { name: 'publish', needs: ['lea', 'hugo', 'soundBook'], run: ({ lea, hugo }) => publish(lea.L, hugo) },
  { name: 'homeBook', needs: ['server'], run: () => homeBook() },
  { name: 'pageEditor', needs: ['lea'], run: ({ lea }) => pageEditor(lea.L) },
  { name: 'printTab', needs: ['lea'], run: ({ lea }) => printTab(lea.L) },
  { name: 'glassContrast', needs: ['lea'], run: ({ lea }) => glassContrast(lea.L) },
];

const built = await runSteps(STEPS, SETUPS);
await finish(...[built.lea?.L, built.hugo].filter(Boolean));
