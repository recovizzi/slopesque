// End-to-end, the Dessin app (openspec: add-draw-app): Léa opens Dessin from the launcher, makes a blank square page,
// draws a rectangle, undoes and redoes it, saves, closes (the project on the home), reloads the panel (the project is
// still there, IndexedDB) and reopens it, downloads it as a PNG; the chat folds when Dessin opens in a narrow panel.
// Later steps (tools, outputs, animation) go in their own files in draw/, called from here.
import { admin, failures, prepareShots, startServer, stopServer } from './lib.mjs';
import { firstProject } from './draw/project.mjs';
import { narrowPanel } from './draw/narrow.mjs';
import { reopen } from './draw/reopen.mjs';
import { openPlayer } from './draw/setup.mjs';

prepareShots();
await startServer();
const key = admin('rooms:create', '--name', 'Dessin (e2e)').match(/[A-Z0-9]{4}-[A-Z0-9]{4}/)[0];

const { L, l } = await openPlayer(key);
await firstProject({ l });
const p = await reopen({ L, l });
await narrowPanel({ L, p });

await L.close();
await stopServer();
console.log(failures() ? `\n${failures()} échec(s).` : '\nTout est bon.');
process.exit(failures() ? 1 : 0);
