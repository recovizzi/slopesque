// End-to-end: two players with the real extension, the real server and its services (`pnpm services:up`, `pnpm build`).
// The steps (one file per milestone, in `run/`) are run in order, the players and pages passed explicitly.
import { admin, failures, prepareShots, startServer, stopServer } from './lib.mjs';
import { cards } from './run/cards.mjs';
import { chat } from './run/chat.mjs';
import { commands } from './run/commands.mjs';
import { games } from './run/games.mjs';
import { lowtideEffects } from './run/lowtide-effects.mjs';
import { persistent } from './run/persistent.mjs';
import { pictures } from './run/pictures.mjs';
import { restart } from './run/restart.mjs';

prepareShots();
await startServer();
const key = admin('rooms:create', '--name', 'Les pays (e2e)').match(/[A-Z0-9]{4}-[A-Z0-9]{4}/)[0];

const { A, B, a, b } = await chat({ key });
await pictures({ a, b });
await commands({ a, b });
await games({ a, b });
await cards({ a, b });
await lowtideEffects({ a, b });
await restart({ A, a, b, key });
await persistent();

await A.close();
await B.close();
await stopServer();
console.log(failures() ? `\n${failures()} échec(s)` : '\nTout est bon.');
process.exit(failures() ? 1 : 0);
