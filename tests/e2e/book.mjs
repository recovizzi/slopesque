// End-to-end, Ma Petite Histoire (openspec add-book-app): Léa opens it from the launcher (the development build), makes
// her first book, then two more; searches (« / », Ctrl+F) and filters them; sets her author's name in the Paramètres
// (the next new book takes it); downloads a book as a `.mph` and imports it back, a file that is no `.mph` refused;
// closes the panel and opens it again (the books, the book left open, kept on the device); and every screen in light
// and dark, at 360, 780 and 1280 px, and in a low panel; turns the automatic backup on; opens a single-file book in
// `file://`, offline, in Chromium and Firefox (the fixture file, until the panel downloads one). The steps are in
// book/.
import { player, startServer } from './lib.mjs';
import { createRoom, enter, finish } from './room.mjs';
import { firstBooks } from './book/home.mjs';
import { settings } from './book/settings.mjs';
import { mphRoundTrip } from './book/mph.mjs';
import { kept, sizes } from './book/sizes.mjs';
import { autoBackup, manifest } from './book/backups.mjs';
import { fixtureHtml, offline } from './book/offline.mjs';

await startServer();
const key = createRoom('Ma Petite Histoire (e2e)');
manifest();
const L = await player('light', { downloads: true });
const l = await enter(L, 'Léa', key);

await firstBooks(l);
await settings(l);
await mphRoundTrip(l);
await kept(L, l);
await sizes(L);
await autoBackup(L);
await offline(fixtureHtml(), 'the fixture single file');

await finish(L);
