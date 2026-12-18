// End-to-end, Ma Petite Histoire (openspec add-book-app): its steps, in order, are in the table below and in the
// README's (each step's file in book/ says what it checks); `node book.mjs --only <step>[,<step>]` runs some alone.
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
import {
  closeLab,
  labBands,
  labColours,
  labDressing,
  labEndpapers,
  labHand,
  labPage,
  labReload,
  labRotation,
  labStaples,
  labTurns,
} from './book/lab.mjs';
import { welcomeOnce } from './book/welcome.mjs';
import { sounds } from './book/sound.mjs';
import { offlineTurn, pageTurnSound } from './book/page-turn-sound.mjs';
import { fixtureHtml, offline } from './book/offline.mjs';
import { outputs, singleFile, soundBookSeed } from './book/outputs.mjs';
import { outputScreens } from './book/outputs-screens.mjs';
import { publish } from './book/publish.mjs';
import { homeBook } from './book/home-book.mjs';
import { flatReader } from './book/flat-reader.mjs';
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
  /** The 3D engine's lab in a browser of its own (no server, no extension), for the lab's steps. */
  labPage: { build: () => labPage() },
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
  { name: 'welcome', needs: ['lea'], run: ({ lea }) => welcomeOnce(lea.L) },
  { name: 'preview', needs: ['lea'], run: ({ lea }) => preview(lea.L) },
  ...Object.entries({
    labColours,
    labHand,
    labDressing,
    labRotation,
    labStaples,
    labTurns,
    labBands,
    labEndpapers,
    labReload,
  }).map(([name, run]) => ({ name, needs: ['labPage'], run: ({ labPage: lab }) => run(lab) })),
  { name: 'sounds', needs: ['lea'], run: ({ lea }) => sounds(lea.L) },
  { name: 'pageTurnSound', needs: ['lea'], run: ({ lea }) => pageTurnSound(lea.L) },
  {
    name: 'offlineFixture',
    run: () => offline(fixtureHtml(), 'the fixture single file', { fixture: true }),
  },
  {
    name: 'offlineSoft',
    run: () =>
      offline(fixtureHtml({ kind: 'stapled', finish: 'paper' }), 'the soft fixture single file', {
        fixture: true,
        binding: 'stapled',
      }),
  },
  {
    name: 'offlinePerfect',
    run: () =>
      offline(fixtureHtml({ kind: 'perfectBound', finish: 'print' }), 'the perfect bound fixture single file', {
        fixture: true,
        binding: 'perfectBound',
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
  { name: 'flatReader', needs: ['server'], run: () => flatReader() },
  { name: 'pageEditor', needs: ['lea'], run: ({ lea }) => pageEditor(lea.L) },
  { name: 'printTab', needs: ['lea'], run: ({ lea }) => printTab(lea.L) },
  { name: 'glassContrast', needs: ['lea'], run: ({ lea }) => glassContrast(lea.L) },
];

const built = await runSteps(STEPS, SETUPS);
if (built.labPage) await closeLab(built.labPage);
await finish(...[built.lea?.L, built.hugo].filter(Boolean));
